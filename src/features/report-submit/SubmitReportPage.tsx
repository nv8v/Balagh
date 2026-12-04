import { zodResolver } from "@hookform/resolvers/zod";
import { Check, LoaderCircle, Send } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { defaultCity, useReferenceData } from "@/data/reference";
import { useCreateReport } from "@/data/reports";
import { errorMessageKey } from "@/domain/errors";
import { limits } from "@/domain/limits";
import { createReportSchema, type ReportFormValues } from "@/domain/report-schema";
import { CategoryIcon } from "@/features/reports-ui/CategoryIcon";
import { useFormat } from "@/i18n/formatting";
import { cn } from "@/shared/lib/cn";
import { Alert } from "@/shared/ui/Alert";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Field, FieldError, Input, Select, Textarea, describedBy } from "@/shared/ui/Field";
import { PageHeader } from "@/shared/ui/PageHeader";
import { ErrorState, LoadingState } from "@/shared/ui/States";
import { useToast } from "@/shared/ui/Toast";
import { LocationSection } from "./LocationSection";
import { PhotoPicker, type PickedPhoto } from "./PhotoPicker";

const anchors: Record<keyof ReportFormValues, string> = {
  categoryId: "field-category",
  description: "field-description",
  arrondissementId: "field-arrondissement",
  neighborhoodId: "field-neighborhood",
  address: "field-address",
  location: "field-location",
  photoCount: "field-photos",
};

/** Numbered section title; the number becomes a check once the section's required fields are filled. */
function SectionLegend({ step, done, children }: { step: number; done: boolean; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <legend className="mb-6 flex items-center gap-3 text-xl font-semibold">
      <span
        aria-hidden={!done}
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-full text-base font-bold transition-colors duration-300",
          done ? "bg-success text-success-bg" : "bg-accent text-on-accent",
        )}
      >
        {done ? <Check aria-hidden className="size-5 animate-pop-in" /> : step}
        {done && <span className="sr-only">{t("submit.sectionDone")}</span>}
      </span>
      {children}
    </legend>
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
  const summary = useRef<HTMLDivElement>(null);
  const [invalidAttempts, setInvalidAttempts] = useState(0);
  const city = defaultCity(reference.data);
  const schema = useMemo(() => createReportSchema(city ?? null), [city]);

  const form = useForm<ReportFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { categoryId: "", description: "", arrondissementId: "", neighborhoodId: "", address: "", location: null, photoCount: 0 },
  });
  const { errors, isSubmitting, submitCount } = form.formState;
  const arrondissementId = useWatch({ control: form.control, name: "arrondissementId" });
  const description = useWatch({ control: form.control, name: "description" }) ?? "";
  const categoryId = useWatch({ control: form.control, name: "categoryId" });
  const location = useWatch({ control: form.control, name: "location" });
  const whatDone = Boolean(categoryId) && description.trim().length >= limits.descriptionMin;
  const whereDone = Boolean(arrondissementId) && Boolean(location);

  // Move focus to the error summary after each rejected submission.
  useEffect(() => {
    if (invalidAttempts > 0) summary.current?.focus();
  }, [invalidAttempts]);

  if (reference.isPending) return <LoadingState />;
  if (reference.isError) return <div className="container-page py-10"><ErrorState error={reference.error} onRetry={() => void reference.refetch()} /></div>;
  if (!city) return <div className="container-page py-10"><ErrorState error={new Error("city_invalid")} /></div>;

  const data = reference.data;
  const neighborhoods = data.neighborhoods.filter((n) => n.arrondissement_id === arrondissementId);
  const errorText = (key: keyof ReportFormValues) => {
    const message = errors[key]?.message;
    return message ? t(message, { min: limits.descriptionMin, max: limits.photosMax }) : undefined;
  };
  const errorEntries = (Object.keys(anchors) as Array<keyof ReportFormValues>).filter((key) => errors[key]);

  const onSubmit = form.handleSubmit(
    async (values) => {
      try {
        const created = await createReport.mutateAsync({
          cityId: city.id,
          arrondissementId: values.arrondissementId,
          neighborhoodId: values.neighborhoodId || undefined,
          categoryId: values.categoryId,
          description: values.description,
          address: values.address,
          lat: values.location!.lat,
          lng: values.location!.lng,
          photos: photos.map((item) => item.photo),
        });
        toast(t("submit.successToast", { reference: created.reference }));
        if (created.failedPhotos > 0) toast(t("submit.photoUploadFailed", { count: created.failedPhotos }), "danger");
        navigate(`/my-reports/${created.id}?created=1`);
      } catch (error) {
        toast(t(errorMessageKey(error)), "danger");
      }
    },
    () => setInvalidAttempts((count) => count + 1),
  );

  return (
    <div className="container-page max-w-3xl pb-10">
      <PageHeader title={t("submit.title")} description={t("submit.subtitle")} />
      <form onSubmit={onSubmit} noValidate className="space-y-6">
        {submitCount > 0 && errorEntries.length > 0 && (
          <div ref={summary} tabIndex={-1} className="focus:outline-none">
            <Alert tone="danger" title={t("submit.errorSummary")}>
              <ul className="list-disc space-y-1 ps-5">
                {errorEntries.map((key) => (
                  <li key={key}>
                    <a href={`#${anchors[key]}`} className="underline underline-offset-2">
                      {errorText(key)}
                    </a>
                  </li>
                ))}
              </ul>
            </Alert>
          </div>
        )}
        {createReport.isError && <Alert tone="danger">{t(errorMessageKey(createReport.error))}</Alert>}

        <div aria-hidden className="flex items-center gap-2">
          <span className={cn("h-1.5 flex-1 rounded-full transition-colors duration-500", whatDone ? "bg-success" : "bg-primary")} />
          <span className={cn("h-1.5 flex-1 rounded-full transition-colors duration-500", whereDone ? "bg-success" : whatDone ? "bg-primary" : "bg-border")} />
        </div>

        <Card className="p-5 animate-fade-rise sm:p-7">
          <fieldset className="space-y-6">
            <SectionLegend step={1} done={whatDone}>
              {t("submit.sectionWhat")}
            </SectionLegend>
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
                    {data.categories.map((category) => (
                      <label
                        key={category.id}
                        className={cn(
                          "group flex min-h-16 cursor-pointer items-center gap-3 rounded-xl border-2 border-border bg-surface p-3 transition-[border-color,background-color,transform] duration-200",
                          "hover:-translate-y-px hover:border-primary",
                          "has-checked:border-primary has-checked:bg-accent has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus",
                        )}
                      >
                        <input
                          type="radio"
                          name={field.name}
                          value={category.id}
                          checked={field.value === category.id}
                          onChange={() => field.onChange(category.id)}
                          className="sr-only"
                        />
                        <CategoryIcon
                          icon={category.icon}
                          className="transition-colors duration-200 group-hover:bg-primary group-hover:text-on-primary group-has-checked:bg-primary group-has-checked:text-on-primary"
                        />
                        <span className="flex-1 font-medium">{format.label(category.labels)}</span>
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
                {t("submit.photos")} <span className="text-sm font-normal text-text-muted">({t("common.optional")})</span>
              </p>
              <PhotoPicker
                photos={photos}
                onChange={(next) => {
                  setPhotos(next);
                  form.setValue("photoCount", next.length, { shouldValidate: submitCount > 0 });
                }}
              />
              <p className="text-sm text-text-muted">{t("photos.privacy")}</p>
            </div>
          </fieldset>
        </Card>

        <Card className="p-5 animate-fade-rise sm:p-7" style={{ animationDelay: "120ms" }}>
          <fieldset className="space-y-6">
            <SectionLegend step={2} done={whereDone}>
              {t("submit.sectionWhere")}
            </SectionLegend>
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
          </fieldset>
        </Card>

        <Button type="submit" size="lg" block disabled={isSubmitting} className="sm:w-auto">
          {isSubmitting ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : <Send aria-hidden className="size-5 rtl:-scale-x-100" />}
          {isSubmitting ? t("submit.sending") : t("submit.send")}
        </Button>
      </form>
    </div>
  );
}
