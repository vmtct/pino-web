// PAP-2611: UI preview only, never a live authentication or transport authority.
export const LOCAL_WEBSITE_PREVIEW_ORIGIN = "http://192.168.1.6:8811";
export function isLocalWebsitePreviewOrigin(origin: unknown): boolean {
  return origin === LOCAL_WEBSITE_PREVIEW_ORIGIN;
}
export function readPreviewContact(form: HTMLFormElement, local: boolean): {name:string; phone:string}|null {
  if (!local) return null;
  // No name attribute on these controls: native form submission cannot serialize them.
  const name = form.querySelector<HTMLInputElement>('[data-preview-contact="name"]')?.value.trim() ?? "";
  const phone = (form.querySelector<HTMLInputElement>('[data-preview-contact="phone"]')?.value ?? "").replace(/[\s().-]/g,"");
  return {name,phone};
}
