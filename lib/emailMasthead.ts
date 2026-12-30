// lib/emailMasthead.ts — the 1950s circular masthead for everything PuffPrice
// publishes by email (Dec 27, 2026; Matthew picked "a masthead for things you
// publish"). Ink-and-gold band on top, a small wink sign-off at the bottom.
// The deal data inside stays plain and readable; the era lives in the frame.
// PNGs (email-safe, no webp): public/brand/email/mark.png, wink.png.
import { brand } from "./brand";

const FOREST = "#10291C";
const CREAM = "#F4EAD5";
const GOLD = "#D9AC4F";
const SERIF = "Georgia,'Times New Roman',serif";
const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif";

/** One <tr> for the top of a 600px email table. `edition` is the small line
 *  on the right, e.g. "Monday edition · Dec 28". */
export function mastheadRow(edition: string, baseUrl: string = brand.url): string {
  const e = String(edition ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return `<tr><td style="background:${FOREST};padding:14px 22px 12px;border-bottom:3px double ${GOLD}">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td style="vertical-align:middle"><a href="${baseUrl}" style="text-decoration:none;color:${CREAM}">
      <img src="${baseUrl}/brand/email/mark.png" width="34" height="34" alt="" style="vertical-align:middle;border:0;margin-right:8px">
      <span style="font-family:${SERIF};font-style:italic;font-weight:700;font-size:24px;vertical-align:middle;color:${CREAM}">PuffPrice</span>
    </a></td>
    <td align="right" style="vertical-align:middle;font-family:${SANS};color:${GOLD};font-size:10px;letter-spacing:2px;text-transform:uppercase;line-height:1.5">
      Best Bud For Your Buck$<br><span style="color:${CREAM};opacity:.8">${e}</span>
    </td>
  </tr></table>
</td></tr>`;
}

/** The sign-off line: a small wink beside the independence line, like the fine
 *  print at the foot of an old ad. Inline HTML for a footer paragraph. */
export function winkSignoff(baseUrl: string = brand.url): string {
  return `<img src="${baseUrl}/brand/email/wink.png" width="22" height="22" alt="" style="vertical-align:middle;border:0;margin-right:6px">`;
}
