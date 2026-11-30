import type { RecordData } from "./types.ts";
export function creationDownload(
  resource: string,
  body: RecordData,
): string | undefined {
  if (resource === "coupons" && Number(body.generate_count) > 0)
    return "generated-coupons.csv";
  if (body.download_csv === true) {
    if (resource === "users") return "generated-users.csv";
    if (resource === "gift-codes") return "generated-gift-codes.csv";
  }
}
