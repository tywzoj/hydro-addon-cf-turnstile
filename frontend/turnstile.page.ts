import { $, addPage, AutoloadPage, i18n, NamedPage } from "@hydrooj/ui-default";

import { turnstileBaseUrl } from "../endpoints";

declare global {
    interface Window {
        turnstilePromise?: Promise<void>;
        onTurnstileLoad: () => void;
    }

    // https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/widget-configurations/#complete-configuration-reference
    let turnstile: {
        render: (
            elemId: string,
            options: {
                sitekey: string;
                theme?: "auto" | "light" | "dark";
                size?: "normal" | "compact" | "flexible";
                callback?: (token: string) => void;
                "error-callback"?: () => void;
                "expired-callback"?: () => void;
                execution?: "render" | "execute";
                appearance?: "always" | "execute" | "interaction-only";
                action?: string;
            },
        ) => string;
        reset: (widgetId: string) => void;
    };
}

// Login dialog
const dialogFormSelector = ".dialog--signin form";

addPage(
    new AutoloadPage(
        "turnstile",
        () => {
            if (UserContext?._id) return;
            const siteKey = getTurnstileSiteKey();
            if (!siteKey) return;

            renderTurnstile("cf-turnstile-dialog", siteKey, $(dialogFormSelector), {
                size: "compact",
                theme: "light",
                action: "login",
            });
        },
        () => {
            if (UserContext?._id || !getTurnstileSiteKey() || !$(dialogFormSelector).length) return;
            preloadTurnstileScript();
        },
    ),
);

addPage(
    new NamedPage(
        ["user_login", "user_register", "user_lostpass"],
        (pagename) => {
            const siteKey = getTurnstileSiteKey();
            if (!siteKey) return;

            renderTurnstile("cf-turnstile-main", siteKey, getMainForm(pagename), {
                size: "flexible",
                theme: "light",
                action:
                    pagename === "user_login" ? "login" : pagename === "user_register" ? "register" : "password_reset",
            });
        },
        (pagename) => {
            if (!getTurnstileSiteKey() || !getMainForm(pagename).length) return;
            preloadTurnstileScript();
        },
    ),
);

function getMainForm(pagename: string) {
    return $('form[method="post" i]')
        .not(dialogFormSelector)
        .has(pagename === "user_login" ? "input[name=uname]" : "input[name=mail]")
        .first();
}

function getTurnstileSiteKey(): string | undefined {
    return UiContext.turnstileSiteKey as string | undefined;
}

function preloadTurnstileScript() {
    if (!window.turnstilePromise) {
        void ensureTurnstileScript().catch((err: unknown) => console.error(err));
    }
}

function ensureTurnstileScript() {
    if (window.turnstilePromise) return window.turnstilePromise;

    window.turnstilePromise = new Promise((resolve, reject) => {
        window.onTurnstileLoad = () => resolve();
        const script = document.createElement("script");
        const baseUrl = turnstileBaseUrl(UiContext.turnstileMainlandChina === true);
        script.src = `${baseUrl}/api.js?render=explicit&onload=onTurnstileLoad`;
        script.async = true;
        script.defer = true;
        script.onerror = () => reject(new Error("Failed to load Turnstile script"));
        document.head.appendChild(script);
    });

    return window.turnstilePromise;
}

function renderTurnstile(
    elementId: string,
    siteKey: string,
    form: JQuery<HTMLElement>,
    options?: Omit<
        Parameters<typeof turnstile.render>[1],
        "sitekey" | "callback" | "error-callback" | "expired-callback"
    >,
) {
    if (!form.length || document.getElementById(elementId)) return;
    createTurnstileContainer(elementId, form);
    const submitButton = form.find("input[type=submit]");
    const originalText = submitButton.val() ?? "";
    submitButton.prop("disabled", true).addClass("disabled").val(i18n("Turnstile Validating"));

    void ensureTurnstileScript()
        .then(() => {
            const widgetId = turnstile.render(`#${elementId}`, {
                execution: "render",
                appearance: "always",
                ...options,
                sitekey: siteKey,
                callback: () => {
                    submitButton.prop("disabled", false).removeClass("disabled").val(originalText);
                },
                "error-callback": () => {
                    submitButton.prop("disabled", true).addClass("disabled").val(i18n("Turnstile verification failed"));
                },
                "expired-callback": () => {
                    submitButton.prop("disabled", true).addClass("disabled").val(i18n("Turnstile verification failed"));
                },
            });
            window.addEventListener("pageshow", (event) => {
                if (!event.persisted) return;
                submitButton.prop("disabled", true).addClass("disabled").val(i18n("Turnstile Validating"));
                turnstile.reset(widgetId);
            });
        })
        .catch(() => {
            submitButton.prop("disabled", true).addClass("disabled").val(i18n("Turnstile verification failed"));
        });
}

function createTurnstileContainer(elementId: string, form: JQuery<HTMLElement>) {
    form.append(
        `<div class="row"><div class="columns"><div id="${elementId}" style="margin: 1rem 0;"></div></div></div>`,
    );
}
