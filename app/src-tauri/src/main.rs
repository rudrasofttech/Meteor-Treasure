// Meteor Treasure for Windows (Microsoft Store).
// Shows the bundled game and answers two questions for js/licence.js:
//   store_status  -> is this a trial, how many days are left, has the player bought the game?
//   store_buy     -> open the Microsoft Store purchase window for the full game
// The 15-day trial itself is set up in Partner Center (Pricing and availability > Free trial: 15 days).
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::Serialize;

#[derive(Serialize, Default)]
#[serde(rename_all = "camelCase")]
struct StoreStatus {
    available: bool,   // false when not installed from the Store (e.g. while developing)
    is_trial: bool,
    is_active: bool,
    days_left: i64,
}

#[cfg(windows)]
mod store {
    use super::StoreStatus;
    use windows::core::Interface;
    use windows::Services::Store::{StoreContext, StorePurchaseStatus};
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::Shell::IInitializeWithWindow;

    fn context(hwnd: isize) -> windows::core::Result<StoreContext> {
        let ctx = StoreContext::GetDefault()?;
        // desktop apps must tell the Store which window owns its dialogs
        let init: IInitializeWithWindow = ctx.cast()?;
        unsafe { init.Initialize(HWND(hwnd as *mut _))? };
        Ok(ctx)
    }

    pub fn status(hwnd: isize) -> windows::core::Result<StoreStatus> {
        let ctx = context(hwnd)?;
        let lic = ctx.GetAppLicenseAsync()?.get()?;
        let is_trial = lic.IsTrial()?;
        let mut days_left = 0;
        if is_trial {
            // ExpirationDate is in 100 ns ticks since 1601-01-01; Unix epoch = 11644473600 s after that
            let ticks = lic.ExpirationDate()?.UniversalTime;
            let exp_secs = ticks / 10_000_000 - 11_644_473_600;
            let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs() as i64).unwrap_or(0);
            days_left = ((exp_secs - now) as f64 / 86_400.0).ceil().max(0.0) as i64;
        }
        Ok(StoreStatus { available: true, is_trial, is_active: lic.IsActive()?, days_left })
    }

    pub fn buy(hwnd: isize) -> windows::core::Result<bool> {
        let ctx = context(hwnd)?;
        let product = ctx.GetStoreProductForCurrentAppAsync()?.get()?.Product()?;
        let result = product.RequestPurchaseAsync()?.get()?;
        let st = result.Status()?;
        Ok(st == StorePurchaseStatus::Succeeded || st == StorePurchaseStatus::AlreadyPurchased)
    }
}

fn hwnd_of(window: &tauri::WebviewWindow) -> isize {
    #[cfg(windows)]
    { window.hwnd().map(|h| h.0 as isize).unwrap_or(0) }
    #[cfg(not(windows))]
    { let _ = window; 0 }
}

#[tauri::command]
async fn store_status(window: tauri::WebviewWindow) -> StoreStatus {
    let hwnd = hwnd_of(&window);
    #[cfg(windows)]
    { store::status(hwnd).unwrap_or_default() }
    #[cfg(not(windows))]
    { let _ = hwnd; StoreStatus::default() }
}

#[tauri::command]
async fn store_buy(window: tauri::WebviewWindow) -> bool {
    let hwnd = hwnd_of(&window);
    #[cfg(windows)]
    { store::buy(hwnd).unwrap_or(false) }
    #[cfg(not(windows))]
    { let _ = hwnd; false }
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![store_status, store_buy])
        .run(tauri::generate_context!())
        .expect("error while running Meteor Treasure");
}
