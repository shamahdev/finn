import { Resend } from 'resend';

export const sendVerificationCode = async (
  config: { apiKey: string; from: string },
  to: string,
  code: string,
) => {
  const { error } = await new Resend(config.apiKey).emails.send({
    from: config.from,
    to,
    subject: `${code} is your Finn verification code`,
    text: `Your Finn verification code is ${code}. It expires in 5 minutes.\n\nIf you did not sign up for Finn, you can ignore this email.`,
  });
  if (error) {
    throw new Error(`Resend could not send the verification code: ${error.message}`);
  }
};
