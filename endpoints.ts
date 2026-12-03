export function turnstileBaseUrl(mainlandChina: boolean) {
    return mainlandChina
        ? "https://challenges.cloudflare-cn.com/turnstile/v0"
        : "https://challenges.cloudflare.com/turnstile/v0";
}
