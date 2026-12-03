import type { Context, Handler } from "hydrooj";
import { ForbiddenError, Schema, superagent, SystemError } from "hydrooj";

import { turnstileBaseUrl } from "./endpoints";

declare module "hydrooj" {
    export interface UiContext {
        turnstileSiteKey?: string;
        turnstileMainlandChina?: boolean;
    }
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const packageJson = require("./package.json") as { name: string };
const SITE_KEY = "siteKey";
const SECRET_KEY = "secretKey";
const SETTING_SITE_KEY = `${packageJson.name}.${SITE_KEY}`;
const SETTING_SECRET_KEY = `${packageJson.name}.${SECRET_KEY}`;
const MAINLAND_CHINA = "mainlandChina";
const SETTING_MAINLAND_CHINA = `${packageJson.name}.${MAINLAND_CHINA}`;

export const enum CE_String {
    CF_TURNSTILE_TITLE = "Cloudflare Turnstile",
    SITE_KEY_DESC = "Cloudflare Turnstile Site Key",
    SECRET_KEY_DESC = "Cloudflare Turnstile Secret Key",
    MainlandChina = "Use Mainland China Turnstile endpoints",
    ServiceUnavailable = "Turnstile verification service unavailable",
    ValidationFailed = "Turnstile verification failed",
    SecretKeyNotConfigured = "Turnstile secret key is not configured",
    Validating = "Turnstile Validating",
}

const strings: Record<string, Record<CE_String, string>> = {
    zh: {
        [CE_String.CF_TURNSTILE_TITLE]: "Cloudflare Turnstile 人机验证",
        [CE_String.SITE_KEY_DESC]: "Cloudflare Turnstile 网站密钥",
        [CE_String.SECRET_KEY_DESC]: "Cloudflare Turnstile 服务端密钥",
        [CE_String.MainlandChina]: "使用中国大陆 Turnstile 端点",
        [CE_String.ServiceUnavailable]: "Turnstile 验证服务暂不可用",
        [CE_String.ValidationFailed]: "Turnstile 人机验证失败",
        [CE_String.SecretKeyNotConfigured]: "Turnstile 密钥未配置",
        [CE_String.Validating]: "正在人机验证...",
    },
    zh_TW: {
        [CE_String.CF_TURNSTILE_TITLE]: "Cloudflare Turnstile 人機驗證",
        [CE_String.SITE_KEY_DESC]: "Cloudflare Turnstile 網站密鑰",
        [CE_String.SECRET_KEY_DESC]: "Cloudflare Turnstile 服務端密鑰",
        [CE_String.MainlandChina]: "使用中國大陸 Turnstile 端點",
        [CE_String.ServiceUnavailable]: "Turnstile 驗證服務暫不可用",
        [CE_String.ValidationFailed]: "Turnstile 人機驗證失敗",
        [CE_String.SecretKeyNotConfigured]: "Turnstile 密鑰未配置",
        [CE_String.Validating]: "正在人機驗證...",
    },
    en: {
        [CE_String.CF_TURNSTILE_TITLE]: "Cloudflare Turnstile",
        [CE_String.SITE_KEY_DESC]: "Cloudflare Turnstile Site Key",
        [CE_String.SECRET_KEY_DESC]: "Cloudflare Turnstile Secret Key",
        [CE_String.MainlandChina]: CE_String.MainlandChina,
        [CE_String.ServiceUnavailable]: CE_String.ServiceUnavailable,
        [CE_String.ValidationFailed]: "Turnstile verification failed",
        [CE_String.SecretKeyNotConfigured]: "Turnstile secret key is not configured",
        [CE_String.Validating]: "Turnstile Validating",
    },
};

export const Config = Schema.object({
    [SITE_KEY]: Schema.string().description(CE_String.SITE_KEY_DESC),
    [SECRET_KEY]: Schema.string().description(CE_String.SECRET_KEY_DESC).role("secret"),
    [MAINLAND_CHINA]: Schema.boolean().default(false).description(CE_String.MainlandChina),
}).description(CE_String.CF_TURNSTILE_TITLE);

export function apply(ctx: Context) {
    for (const [lang, strMap] of Object.entries(strings)) {
        ctx.i18n.load(lang, strMap);
    }

    const uiCtxHandler = (handler: Handler) => {
        handler.UiContext.turnstileSiteKey = ctx.setting.get(SETTING_SITE_KEY) as string | undefined;
        handler.UiContext.turnstileMainlandChina = ctx.setting.get(SETTING_MAINLAND_CHINA) === true;
    };

    const postHandler = (action: string) => async (handler: Handler) => {
        if (!ctx.setting.get(SETTING_SITE_KEY)) return; // If site key is not configured, skip verification

        const secretKey = ctx.setting.get(SETTING_SECRET_KEY) as string | undefined;
        if (!secretKey) throw new SystemError(CE_String.SecretKeyNotConfigured);
        const token: unknown = handler.args["cf-turnstile-response"];
        if (typeof token !== "string" || !token) throw new ForbiddenError(CE_String.ValidationFailed);

        const baseUrl = turnstileBaseUrl(ctx.setting.get(SETTING_MAINLAND_CHINA) === true);
        let response: superagent.Response;
        try {
            response = await superagent
                .post(`${baseUrl}/siteverify`)
                .type("form")
                .send({ secret: secretKey, response: token, remoteip: handler.request.ip })
                .timeout(10000);
        } catch {
            ctx.logger.error("Turnstile Siteverify request failed");
            throw new SystemError(CE_String.ServiceUnavailable);
        }

        const result = response.body as { success?: boolean; action?: string } | null;
        if (result?.success !== true || result.action !== action) {
            throw new ForbiddenError(CE_String.ValidationFailed);
        }
    };

    ctx.on("handler/before", uiCtxHandler);
    ctx.on("handler/before/UserLogin#post", postHandler("login"));
    ctx.on("handler/before/UserRegister#post", postHandler("register"));
    ctx.on("handler/before/UserLostPass#post", postHandler("password_reset"));
}
