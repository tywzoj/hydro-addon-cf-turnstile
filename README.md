# Hydro Addon: Cloudflare Turnstile

This addon integrates Cloudflare's Turnstile CAPTCHA into [Hydro](https://github.com/hydro-dev/Hydro)'s login (including the sign-in dialog), registration, and password reset request forms.

## Installation

1. Clone the repository:

    ```bash
    git clone https://github.com/tywzoj/hydro-addon-cf-turnstile.git
    ```

2. Apply the addon to your Hydro instance:

    ```bash
    hydrooj addon add /path/to/hydro-addon-cf-turnstile
    pm2 restart hydrooj
    ```

## Usage

1. Obtain your [Cloudflare Turnstile](https://www.cloudflare.com/application-services/products/turnstile/) site key and secret key from the [Cloudflare dashboard](https://dash.cloudflare.com/).

2. Login as an administrator on Hydro and navigate to the system configuration page.

3. In section "Cloudflare Turnstile", enter your site key and secret key.

4. For a global widget, leave **Use Mainland China Turnstile endpoints** (`mainlandChina`) off. For a **China** widget, enable it to load the widget and verify tokens through `challenges.cloudflare-cn.com`. This requires Turnstile Enterprise, keys from a widget created in the China region, and a backend whose outgoing requests originate from a Mainland China IP. The option applies to all visitors; it does not select a region by visitor IP. See [Turnstile in China](https://developers.cloudflare.com/turnstile/get-started/turnstile-in-china/).

5. Save the configuration.
