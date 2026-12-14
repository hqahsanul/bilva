import { apiBase } from "./bilva-api-base";
export async function submitEnquiry(
  fields: {
    contactName: string;
    email: string;
    phone: string;
    companyName: string;
    message: string;
    consent: boolean;
  },
  attachment?: File | null,
) {
  const file = attachment
    ? {
        name: attachment.name,
        data: await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(",")[1]);
          reader.onerror = () => reject(new Error("Cannot read attachment"));
          reader.readAsDataURL(attachment);
        }),
      }
    : undefined;
  const response = await fetch(apiBase() + "/enquiries", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...fields, file }),
  });
  const body = await response.json();
  if (!response.ok || !body.reference)
    throw Error(body.error?.message || "Unable to submit enquiry.");
  return String(body.reference);
}
