-- Lets a reporter delete a photo they uploaded that was never attached to their report
-- (the report_images insert failed after the upload), while the report is still submitted.
-- Photos referenced by report_images can never be deleted through this policy.
-- Additive: no table, column or existing policy changes.

drop policy if exists "report-images: owner delete orphan" on storage.objects;
create policy "report-images: owner delete orphan" on storage.objects for delete to authenticated
  using (
    bucket_id = 'report-images'
    and public.can_attach_report_image(public.report_id_from_path(name))
    and not exists (select 1 from public.report_images i where i.storage_path = objects.name)
  );
