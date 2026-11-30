/**
 * Build a `mailto:` URL. With several recipients they go in BCC so owners do
 * not see each other's addresses.
 */
export function mailtoHref(
  recipients: string[],
  options: { subject?: string } = {},
): string {
  const emails = [
    ...new Set(recipients.map((e) => e.trim()).filter((e) => e.length > 0)),
  ];
  const params = new URLSearchParams();
  if (options.subject) params.set("subject", options.subject);

  const to = emails.length === 1 ? emails[0] : "";
  if (emails.length > 1) params.set("bcc", emails.join(","));

  // URLSearchParams encodes spaces as "+", which mail clients show literally.
  const query = params.toString().replace(/\+/g, "%20");
  return `mailto:${to}${query ? `?${query}` : ""}`;
}
