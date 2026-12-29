import { Resend } from "resend";
import { checkShabbatGuard } from "@/lib/shabbat-guard";
import { appendMessageLog } from "@/lib/repository";
import type { MessageLog, MessageTemplate } from "@/lib/types";

export interface SendEmailInput {
  memberId: string | null;
  memberName: string;
  to: string;
  subject: string;
  html: string;
  preview: string;
  template: MessageTemplate;
  respectShabbatGuard?: boolean;
}

export async function sendTransactionalEmail(
  input: SendEmailInput
): Promise<{
  mode: "live" | "sandbox" | "queued_shabbat";
  log: MessageLog;
  error?: string;
}> {
  if (input.respectShabbatGuard) {
    const shabbat = checkShabbatGuard();
    if (shabbat.isShabbatWindow) {
      const log = await appendMessageLog({
        memberId: input.memberId,
        memberName: input.memberName,
        channel: "email",
        template: input.template,
        recipient: input.to,
        subjectOrTitle: input.subject,
        preview: input.preview,
        status: "queued_shabbat",
        providerMessageId: null,
        metadata: { reason: shabbat.reason, htmlLength: input.html.length },
      });
      return { mode: "queued_shabbat", log };
    }
  }

  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail =
    process.env.RESEND_FROM_EMAIL || "Or Israel México <socios@orisrael.mx>";

  if (!apiKey) {
    const log = await appendMessageLog({
      memberId: input.memberId,
      memberName: input.memberName,
      channel: "email",
      template: input.template,
      recipient: input.to,
      subjectOrTitle: input.subject,
      preview: input.preview,
      status: "sandbox_logged",
      providerMessageId: `resend_sandbox_${Date.now()}`,
      metadata: { fromEmail, htmlLength: input.html.length },
    });
    return { mode: "sandbox", log };
  }

  try {
    const resend = new Resend(apiKey);
    const result = await resend.emails.send({
      from: fromEmail,
      to: input.to,
      subject: input.subject,
      html: input.html,
    });

    if (result.error) {
      const log = await appendMessageLog({
        memberId: input.memberId,
        memberName: input.memberName,
        channel: "email",
        template: input.template,
        recipient: input.to,
        subjectOrTitle: input.subject,
        preview: input.preview,
        status: "failed",
        providerMessageId: null,
        metadata: { error: result.error.message },
      });
      return { mode: "live", log, error: result.error.message };
    }

    const log = await appendMessageLog({
      memberId: input.memberId,
      memberName: input.memberName,
      channel: "email",
      template: input.template,
      recipient: input.to,
      subjectOrTitle: input.subject,
      preview: input.preview,
      status: "sent",
      providerMessageId: result.data?.id ?? null,
      metadata: { fromEmail },
    });
    return { mode: "live", log };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error desconocido en Resend";
    const log = await appendMessageLog({
      memberId: input.memberId,
      memberName: input.memberName,
      channel: "email",
      template: input.template,
      recipient: input.to,
      subjectOrTitle: input.subject,
      preview: input.preview,
      status: "failed",
      providerMessageId: null,
      metadata: { error: message },
    });
    return { mode: "live", log, error: message };
  }
}
