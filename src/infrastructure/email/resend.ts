import { Resend } from 'resend';

export const sendVerificationCode = async (
  config: { apiKey: string; from: string },
  to: string,
  code: string,
  type: 'sign-in' | 'email-verification' = 'email-verification',
) => {
  const label = type === 'sign-in' ? 'sign-in' : 'verification';
  const { error } = await new Resend(config.apiKey).emails.send({
    from: config.from,
    to,
    subject: `${code} is your Finn ${label} code`,
    text: `Your Finn ${label} code is ${code}. It expires in 5 minutes.\n\nIf you did not request this code, you can ignore this email.`,
  });
  if (error) {
    throw new Error(`Resend could not send the ${label} code: ${error.message}`);
  }
};
