const messages = new Map([
  ["invalid", "Enter a valid email and password."],
  ["signin", "Check your email and password. New accounts need email confirmation."],
  ["password", "Use at least 8 characters for your password."],
  ["signup", "Couldn’t create your account. Check your details and retry."],
  ["confirm", "Check your email to confirm your account."],
  ["google", "Google sign-in is unavailable. Try email instead."],
  ["cancelled", "Google sign-in didn’t finish. Try again."],
  ["signout", "Account sign-out could not be confirmed. Please try again from your account page."],
]);

export function authMessage(code?: string) {
  return messages.get(code ?? "");
}
