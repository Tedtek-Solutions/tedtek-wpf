export const EMAIL_PROVIDER = Symbol(
  'EMAIL_PROVIDER',
);

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface EmailDeliveryResult {
  messageId: string;
}

export interface EmailProvider {
  send(
    message: EmailMessage,
  ): Promise<EmailDeliveryResult>;
}