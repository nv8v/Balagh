import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, Check, LoaderCircle, MapPin, Send } from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Controller, useForm, useWatch, type FieldErrors } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { defaultCity, useReferenceData } from "@/data/reference";
import { useCreateReport } from "@/data/reports";
import { errorMessageKey } from "@/domain/errors";
import { decoyReference, detectFormTrap, minFillMs } from "@/domain/form-traps";
import { limits } from "@/domain/limits";
import { createReportSchema, type ReportFormValues } from "@/domain/report-schema";
import { cityView } from "@/features/map/cityView";
import { CategoryIcon } from "@/features/reports-ui/CategoryIcon";
import { HoneypotField, readHoneypot, reportFormTrap, useElapsed } from "@/features/security/formTraps";
import { useFormat } from "@/i18n/formatting";
import { cn } from "@/shared/lib/cn";
import { Alert } from "@/shared/ui/Alert";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Field, FieldError, Input, Select, Textarea, describedBy } from "@/shared/ui/Field";
import { PageHeader } from "@/shared/ui/PageHeader";
import { ErrorState, LoadingState } from "@/shared/ui/States";
import { useToast } from "@/shared/ui/Toast";
import { HelpCard } from "./HelpCard";
import { useHelpCardDismissed } from "./helpCardStorage";
import { LocationSection } from "./LocationSection";
import { PhotoPicker, type PickedPhoto } from "./PhotoPicker";

const ReportsMap = lazy(() => import("@/features/map/ReportsMap"));

type FieldName = keyof ReportFormValues;

const anchors: Record<FieldName, string> = {
  categoryId: "field-category",
  description: "field-description",
  arrondissementId: "field-arrondissement",
  neighborhoodId: "field-neighborhood",
  address: "field-address",
  location: "field-location",
  photoCount: "field-photos",
};

/** Fields validated before leaving each step; the last step is the review. */
const stepFields: FieldName[][] = [
  ["categoryId", "description", "photoCount"],
  ["arrondissementId", "neighborhoodId", "address", "location"],
  [],
];

const stepOfField = (field: FieldName) => stepFields.findIndex((fields) => fields.includes(field));

function firstError(errors: FieldErrors<ReportFormValues>) {
  return (Object.keys(anchors) as FieldName[]).find((key) => errors[key]);
}

function Stepper({ step, done, labels }: { step: number; done: boolean[]; labels: string[] }) {
  const { t } = useTranslation();
  return (
    <ol aria-label={t("submit.steps")} className="grid grid-cols-3 gap-2">
      {labels.map((label, index) => {
        const current = index === step;
        const complete = done[index] && index < step;
        return (
          <li key={label} aria-current={current ? "step" : undefined} className="space-y-2">
            <span
              aria-hidden
              className={cn(
                "block h-1 rounded-full transition-colors duration-500",
                complete ? "bg-success" : current ? "bg-primary" : "bg-border",
              )}
            />
            <span className={cn("flex items-center gap-2 text-sm", current ? "font-semibold text-text" : "text-text-muted")}>
              <span
                aria-hidden
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold transition-colors duration-300",
                  complete ? "bg-success text-success-bg" : current ? "bg-primary text-on-primary" : "border border-border-strong",
                )}
              >
                {complete ? <Check className="size-3.5 animate-pop-in" /> : index + 1}
              </span>
              <span className="hidden sm:inline">{label}</span>
              {complete && <span className="sr-only">{t("submit.sectionDone")}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function ReviewRow({ label, onEdit, children }: { label: string; onEdit: () => void; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="grid gap-2 py-5 sm:grid-cols-[10rem_1fr_auto] sm:items-start sm:gap-6">
      <dt className="label-style text-xs text-text-muted">{label}</dt>
      <dd className="min-w-0">{children}</dd>
      <dd>
        <Button type="button" variant="ghost" size="sm" onClick={onEdit}>
          {t("submit.edit")}
          <span className="sr-only">{`: ${label}`}</span>
        </Button>
      </dd>
    </div>
  );
}

export default function SubmitReportPage() {
  const { t } = useTranslation();
  const format = useFormat();
  const navigate = useNavigate();
  const toast = useToast();
  const reference = useReferenceData();
  const createReport = useCreateReport();
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const latestPhotos = useRef(photos);
  // Set synchronously on the first Send click, so a double click can never create two reports.
  const submitting = useRef(false);
  const sent = useRef(false);
  const [sending, setSending] = useState(false);
  const summary = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [helpDismissed, setHelpDismissed] = useHelpCardDismissed();
  const elapsed = useElapsed();
  const [invalidAttempts, setInvalidAttempts] = useState(0);
  const [position, setPosition] = useState<{ step: number; direction: number; moved: boolean; focus?: FieldName }>({ step: 0, direction: 1, moved: false });
  const city = defaultCity(reference.data);
  const schema = useMemo(() => createReportSchema(city ?? null), [city]);

  const form = useForm<ReportFormValues>({
    // Errors appear when a field is left, then update live, so nothing turns red mid-typing.
    mode: "onTouched",
    resolver: zodResolver(schema),
    defaultValues: { categoryId: "", description: "", arrondissementId: "", neighborhoodId: "", address: "", location: null, photoCount: 0 },
  });
  const { errors, submitCount } = form.formState;
  const values = useWatch({ control: form.control });
  const arrondissementId = values.arrondissementId ?? "";
  const description = values.description ?? "";
  const location = values.location?.lat !== undefined && values.location.lng !== undefined ? { lat: values.location.lat, lng: values.location.lng } : null;
  const whatDone = Boolean(values.categoryId) && description.trim().length >= limits.descriptionMin;
  const whereDone = Boolean(arrondissementId) && Boolean(location);
  const { step } = position;

  useEffect(() => () => latestPhotos.current.forEach((item) => URL.revokeObjectURL(item.previewUrl)), []);

  // Photo updates read the latest list rather than a render-time copy, so a removal during
  // processing can never resurrect a photo whose preview URL was already revoked.
  const updatePhotos = (next: PickedPhoto[]) => {
    latestPhotos.current = next;
    setPhotos(next);
    form.setValue("photoCount", next.length, { shouldValidate: submitCount > 0 || Boolean(form.formState.errors.photoCount) });
  };
  const addPhoto = (item: PickedPhoto) => {
    if (latestPhotos.current.length >= limits.photosMax) {
      URL.revokeObjectURL(item.previewUrl);
      return;
    }
    updatePhotos([...latestPhotos.current, item]);
  };
  const removePhoto = (id: string) => {
    const item = latestPhotos.current.find((photo) => photo.id === id);
    if (item) URL.revokeObjectURL(item.previewUrl);
    updatePhotos(latestPhotos.current.filter((photo) => photo.id !== id));
  };

  // Move focus to the error summary after each rejected submission.
  useEffect(() => {
    if (invalidAttempts > 0) summary.current?.focus();
  }, [invalidAttempts]);

  // After a step change, focus the requested field or the new step's heading.
  useEffect(() => {
    if (!position.moved) return;
    const target = position.focus ? document.getElementById(anchors[position.focus]) : heading.current;
    target?.focus({ preventScroll: true });
    heading.current?.closest("form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [position]);

  if (reference.isPending) return <LoadingState />;
  if (reference.isError) return <div className="container-page py-10"><ErrorState error={reference.error} onRetry={() => void reference.refetch()} /></div>;
  if (!city) return <div className="container-page py-10"><ErrorState error={new Error("city_invalid")} /></div>;

  const data = reference.data;
  const neighborhoods = data.neighborhoods.filter((n) => n.arrondissement_id === arrondissementId);
  const errorText = (key: FieldName) => {
    const message = errors[key]?.message;
    return message ? t(message, { min: limits.descriptionMin, max: limits.photosMax }) : undefined;
  };
  const errorEntries = (Object.keys(anchors) as FieldName[]).filter((key) => errors[key]);
  const stepLabels = [t("submit.sectionWhat"), t("submit.sectionWhere"), t("submit.sectionReview")];
  const lastStep = stepLabels.length - 1;

  const goTo = (next: number, focusField?: FieldName) => {
    setPosition((current) => ({ step: next, direction: next >= current.step ? 1 : -1, moved: true, focus: focusField }));
  };

  /** Validates the current step and moves forward exactly one step; never submits. */
  const next = async () => {
    const from = step;
    if (from >= lastStep) return;
    const valid = await form.trigger(stepFields[from]);
    if (valid) goTo(from + 1);
    else {
      const field = stepFields[from]!.find((key) => form.getFieldState(key).error);
      if (field) document.getElementById(anchors[field])?.focus();
    }
  };

  const create = async (submitted: ReportFormValues) => {
    try {
      const created = await createReport.mutateAsync({
        cityId: city.id,
        arrondissementId: submitted.arrondissementId,
        neighborhoodId: submitted.neighborhoodId || undefined,
        categoryId: submitted.categoryId,
        description: submitted.description,
        address: submitted.address,
        lat: submitted.location!.lat,
        lng: submitted.location!.lng,
        photos: latestPhotos.current.map((item) => ({ ...item.photo, capturedAt: item.capturedAt, source: item.source })),
      });
      toast(t("submit.successToast", { reference: created.reference }));
      if (created.failedPhotos > 0) toast(t("submit.photoUploadFailed", { count: created.failedPhotos }), "danger");
      sent.current = true;
      navigate(`/my-reports/${created.id}?created=1`);
    } catch (error) {
      toast(t(errorMessageKey(error)), "danger");
    }
  };

  const rejectInvalid = (invalid: FieldErrors<ReportFormValues>) => {
    const field = firstError(invalid);
    if (field && stepOfField(field) !== step) goTo(stepOfField(field));
    setInvalidAttempts((count) => count + 1);
  };

  /** The only path that creates a report: an explicit, single click on Send in the review step. */
  const send = async (event: MouseEvent<HTMLButtonElement>) => {
    // The second click of a double click (e.g. on Continue in step 2) must not send.
    if (event.detail > 1 || step !== lastStep || submitting.current) return;
    submitting.current = true;
    setSending(true);
    const elapsedMs = elapsed();
    const trap = detectFormTrap({ honeypot: readHoneypot(event.currentTarget.form), elapsedMs, minFillMs: minFillMs.report });
    if (trap) {
      // Nothing is sent; the bot gets the same confirmation a real submission would.
      reportFormTrap(trap, "report", elapsedMs);
      await new Promise((resolve) => setTimeout(resolve, 700 + Math.random() * 900));
      toast(t("submit.successToast", { reference: decoyReference(city.code || "CAS") }));
      sent.current = true;
      navigate("/my-reports");
      return;
    }
    try {
      await form.handleSubmit(create, rejectInvalid)();
    } finally {
      // After a success the page navigates away; keep the lock so nothing is sent twice.
      if (!sent.current) {
        submitting.current = false;
        setSending(false);
      }
    }
  };

  const category = data.categories.find((item) => item.id === values.categoryId);
  const arrondissement = data.arrondissements.find((item) => item.id === arrondissementId);
  const neighborhood = data.neighborhoods.find((item) => item.id === values.neighborhoodId);

  return (
    <div className="container-page max-w-3xl pb-10">
      <PageHeader title={t("submit.title")} description={t("submit.subtitle")} />
      {!helpDismissed && (
        <HelpCard
          onDismiss={() => {
            setHelpDismissed(true);
            // The dismiss button disappears; keep keyboard focus at the start of the form.
            heading.current?.focus();
          }}
        />
      )}
      <form
        onSubmit={(event) => {
          // Enter in a field only ever advances a step; sending needs the explicit Send button.
          event.preventDefault();
          if (step < lastStep) void next();
        }}
        noValidate
        className="relative scroll-mt-24 space-y-6"
      >
        <HoneypotField />
        <Stepper step={step} done={[whatDone, whereDone, false]} labels={stepLabels} />

        {submitCount > 0 && errorEntries.length > 0 && (
          <div ref={summary} tabIndex={-1} className="focus:outline-none">
            <Alert tone="danger" title={t("submit.errorSummary")}>
              <ul className="list-disc space-y-1 ps-5">
                {errorEntries.map((key) => (
                  <li key={key}>
                    <a
                      href={`#${anchors[key]}`}
                      className="underline underline-offset-2"
                      onClick={(event) => {
                        if (stepOfField(key) === step) return;
                        event.preventDefault();
                        goTo(stepOfField(key), key);
                      }}
                    >
                      {errorText(key)}
                    </a>
                  </li>
                ))}
              </ul>
            </Alert>
          </div>
        )}
        {createReport.isError && <Alert tone="danger">{t(errorMessageKey(createReport.error))}</Alert>}

        <Card
          key={step}
          className={cn("overflow-hidden p-5 sm:p-7", position.direction > 0 ? "animate-step-forward" : "animate-step-back")}
        >
          <fieldset className="space-y-6">
            <legend className="mb-6 w-full">
              <span className="label-style block text-xs text-text-muted">{t("submit.stepOf", { current: step + 1, total: stepLabels.length })}</span>
              <h2 ref={heading} tabIndex={-1} className="mt-1 text-2xl font-bold focus:outline-none">
                {stepLabels[step]}
              </h2>
            </legend>

            {step === 0 && (
              <>
                <Controller
                  control={form.control}
                  name="categoryId"
                  render={({ field }) => (
                    <div
                      id="field-category"
                      role="radiogroup"
                      tabIndex={-1}
                      aria-labelledby="field-category-label"
                      aria-describedby={describedBy("field-category", { error: errors.categoryId })}
                      className="space-y-2"
                    >
                      <p id="field-category-label" className="font-semibold">
                        {t("submit.category")}
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {data.categories.map((item) => (
                          <label
                            key={item.id}
                            className={cn(
                              "group flex min-h-16 cursor-pointer items-center gap-3 rounded-lg border-2 border-border bg-surface p-3 transition-[border-color,background-color,transform] duration-200",
                              "hover:-translate-y-px hover:border-primary",
                              "has-checked:border-primary has-checked:bg-accent has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus",
                            )}
                          >
                            <input
                              type="radio"
                              name={field.name}
                              value={item.id}
                              checked={field.value === item.id}
                              onChange={() => field.onChange(item.id)}
                              className="sr-only"
                            />
                            <CategoryIcon
                              icon={item.icon}
                              className="transition-colors duration-200 group-hover:bg-primary group-hover:text-on-primary group-has-checked:bg-primary group-has-checked:text-on-primary"
                            />
                            <span className="flex-1 font-medium">{format.label(item.labels)}</span>
                            <Check aria-hidden className="size-5 shrink-0 text-on-accent opacity-0 transition-opacity group-has-checked:opacity-100" />
                          </label>
                        ))}
                      </div>
                      {errors.categoryId && <FieldError id="field-category-error">{errorText("categoryId")}</FieldError>}
                    </div>
                  )}
                />

                <Field
                  id="field-description"
                  label={t("submit.description")}
                  hint={t("submit.descriptionHint", { min: limits.descriptionMin, max: limits.descriptionMax, count: description.trim().length })}
                  error={errorText("description")}
                >
                  <Textarea
                    id="field-description"
                    maxLength={limits.descriptionMax}
                    dir="auto"
                    placeholder={t("submit.descriptionPlaceholder")}
                    aria-invalid={Boolean(errors.description)}
                    aria-describedby={describedBy("field-description", { hint: true, error: errors.description })}
                    {...form.register("description")}
                  />
                </Field>

                <div id="field-photos" tabIndex={-1} className="space-y-2">
                  <p className="font-semibold">
                    {t("submit.photos")} <span className="text-sm font-normal text-text-muted">({t("common.required")})</span>
                  </p>
                  <PhotoPicker photos={photos} onAdd={addPhoto} onRemove={removePhoto} />
                  {errors.photoCount && <FieldError id="field-photos-error">{errorText("photoCount")}</FieldError>}
                  <p className="text-sm text-text-muted">{t("photos.privacy")}</p>
                </div>
              </>
            )}

            {step === 1 && (
              <>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field id="field-arrondissement" label={t("geo.arrondissement")} error={errorText("arrondissementId")}>
                    <Select
                      id="field-arrondissement"
                      aria-invalid={Boolean(errors.arrondissementId)}
                      aria-describedby={describedBy("field-arrondissement", { error: errors.arrondissementId })}
                      {...form.register("arrondissementId", { onChange: () => form.setValue("neighborhoodId", "") })}
                    >
                      <option value="">{t("submit.chooseArrondissement")}</option>
                      {data.prefectures
                        .filter((prefecture) => prefecture.city_id === city.id)
                        .map((prefecture) => (
                          <optgroup key={prefecture.id} label={format.label(prefecture.labels)}>
                            {data.arrondissements
                              .filter((a) => a.prefecture_id === prefecture.id)
                              .map((a) => (
                                <option key={a.id} value={a.id}>
                                  {format.label(a.labels)}
                                </option>
                              ))}
                          </optgroup>
                        ))}
                    </Select>
                  </Field>
                  <Field id="field-neighborhood" label={t("geo.neighborhood")} optionalLabel={t("common.optional")} hint={t("submit.neighborhoodHint")}>
                    <Select
                      id="field-neighborhood"
                      disabled={!arrondissementId}
                      aria-describedby={describedBy("field-neighborhood", { hint: true })}
                      {...form.register("neighborhoodId")}
                    >
                      <option value="">{t("submit.chooseNeighborhood")}</option>
                      {neighborhoods.map((n) => (
                        <option key={n.id} value={n.id}>
                          {format.label(n.labels)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <Field id="field-address" label={t("submit.address")} optionalLabel={t("common.optional")} error={errorText("address")}>
                  <Input
                    id="field-address"
                    maxLength={limits.addressMax}
                    dir="auto"
                    autoComplete="street-address"
                    placeholder={t("submit.addressPlaceholder")}
                    aria-invalid={Boolean(errors.address)}
                    aria-describedby={describedBy("field-address", { error: errors.address })}
                    {...form.register("address")}
                  />
                </Field>
                <div id="field-location" tabIndex={-1} className="space-y-2">
                  <p className="font-semibold">{t("submit.location")}</p>
                  <Controller
                    control={form.control}
                    name="location"
                    render={({ field }) => (
                      <LocationSection city={city} value={field.value ?? null} onChange={field.onChange} errorId={errors.location ? "field-location-error" : undefined} />
                    )}
                  />
                  {errors.location && <FieldError id="field-location-error">{errorText("location")}</FieldError>}
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <p className="text-text-muted">{t("submit.reviewIntro")}</p>
                <dl className="divide-y divide-border border-y border-border">
                  <ReviewRow label={t("submit.category")} onEdit={() => goTo(0, "categoryId")}>
                    {category && (
                      <span className="flex items-center gap-3 font-medium">
                        <CategoryIcon icon={category.icon} />
                        {format.label(category.labels)}
                      </span>
                    )}
                  </ReviewRow>
                  <ReviewRow label={t("submit.description")} onEdit={() => goTo(0, "description")}>
                    <p dir="auto" className="break-words whitespace-pre-line">
                      {description}
                    </p>
                  </ReviewRow>
                  <ReviewRow label={t("submit.photos")} onEdit={() => goTo(0, "photoCount")}>
                    <div className="space-y-2">
                      <p>{t("submit.photosCount", { count: photos.length })}</p>
                      {photos.length > 0 && (
                        <ul className="flex flex-wrap gap-2">
                          {photos.map((item) => (
                            <li key={item.id}>
                              <img src={item.previewUrl} alt="" className="size-16 rounded-md border border-border object-cover" />
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </ReviewRow>
                  <ReviewRow label={t("submit.location")} onEdit={() => goTo(1, "location")}>
                    <div className="space-y-1">
                      {arrondissement && <p className="font-medium">{format.label(arrondissement.labels)}</p>}
                      {neighborhood && <p className="text-text-muted">{format.label(neighborhood.labels)}</p>}
                      {values.address && (
                        <p dir="auto" className="text-text-muted">
                          {values.address}
                        </p>
                      )}
                      {location && (
                        <>
                          <p className="flex items-center gap-1.5 text-sm text-success">
                            <MapPin aria-hidden className="size-4" />
                            {t("submit.locationSet")}
                          </p>
                          <p dir="ltr" className="font-mono text-sm text-text-muted rtl:text-end">
                            {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
                          </p>
                          <Suspense fallback={<LoadingState label={t("map.loading")} />}>
                            <ReportsMap
                              className="mt-2 h-48"
                              label={t("submit.reviewMapLabel")}
                              view={{ ...cityView(city), center: [location.lat, location.lng], zoom: 16 }}
                              points={[{ id: "review", lat: location.lat, lng: location.lng, status: "submitted" }]}
                            />
                          </Suspense>
                        </>
                      )}
                    </div>
                  </ReviewRow>
                </dl>
              </>
            )}
          </fieldset>
        </Card>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          {step > 0 ? (
            <Button type="button" variant="ghost" disabled={sending} onClick={() => goTo(step - 1)}>
              <ArrowLeft aria-hidden className="size-5 rtl:-scale-x-100" />
              {t("submit.back")}
            </Button>
          ) : (
            <span />
          )}
          {/* Distinct keys: React must not reuse the Continue button's DOM node as the Send button. */}
          {step < lastStep ? (
            <Button key="next" type="button" size="lg" onClick={() => void next()}>
              {t("submit.next")}
              <ArrowRight aria-hidden className="size-5 rtl:-scale-x-100" />
            </Button>
          ) : (
            <Button key="send" type="button" size="lg" disabled={sending} aria-busy={sending} onClick={(event) => void send(event)}>
              {sending ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : <Send aria-hidden className="size-5 rtl:-scale-x-100" />}
              {sending ? t("submit.sending") : t("submit.send")}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
