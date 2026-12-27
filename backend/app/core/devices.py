"""What someone comes with, from what their app or their browser says of it. Anyone can send anything: only what has the
right shape is kept, and never the whole of what a browser says."""

import re

# What Apple calls each model, from the list that comes with Xcode (`device_traits.db`). Its numbers do not follow the
# names: "iPhone18,1" is an iPhone 17 Pro. A model that is missing shows under its number until it is added here, which
# also names those already counted.
MODELS = {
    "iPhone11,2": "iPhone XS",
    "iPhone11,4": "iPhone XS Max",
    "iPhone11,6": "iPhone XS Max",
    "iPhone11,8": "iPhone XR",
    "iPhone12,1": "iPhone 11",
    "iPhone12,3": "iPhone 11 Pro",
    "iPhone12,5": "iPhone 11 Pro Max",
    "iPhone12,8": "iPhone SE (2nd generation)",
    "iPhone13,1": "iPhone 12 mini",
    "iPhone13,2": "iPhone 12",
    "iPhone13,3": "iPhone 12 Pro",
    "iPhone13,4": "iPhone 12 Pro Max",
    "iPhone14,2": "iPhone 13 Pro",
    "iPhone14,3": "iPhone 13 Pro Max",
    "iPhone14,4": "iPhone 13 mini",
    "iPhone14,5": "iPhone 13",
    "iPhone14,6": "iPhone SE (3rd generation)",
    "iPhone14,7": "iPhone 14",
    "iPhone14,8": "iPhone 14 Plus",
    "iPhone15,2": "iPhone 14 Pro",
    "iPhone15,3": "iPhone 14 Pro Max",
    "iPhone15,4": "iPhone 15",
    "iPhone15,5": "iPhone 15 Plus",
    "iPhone16,1": "iPhone 15 Pro",
    "iPhone16,2": "iPhone 15 Pro Max",
    "iPhone17,1": "iPhone 16 Pro",
    "iPhone17,2": "iPhone 16 Pro Max",
    "iPhone17,3": "iPhone 16",
    "iPhone17,4": "iPhone 16 Plus",
    "iPhone17,5": "iPhone 16e",
    "iPhone18,1": "iPhone 17 Pro",
    "iPhone18,2": "iPhone 17 Pro Max",
    "iPhone18,3": "iPhone 17",
    "iPhone18,4": "iPhone Air",
    "iPhone18,5": "iPhone 17e",
    "iPhone19,2": "iPhone 18 Pro",
    "iPhone19,3": "iPhone 18 Pro Max",
    "iPhone19,4": "iPhone Duo",
    "iPhone19,7": "iPhone 18 Pro Max",
}
UNKNOWN = ""
COMPUTERS = ("Mac", "Windows", "Linux", "Chromebook")

_IDENTIFIER = re.compile(r"[A-Za-z]{3,16}\d{1,3},\d{1,3}")
_COUNTRY = re.compile(r"[A-Z]{2}")
_ROBOT = re.compile(
    r"(?<!cu)bot\b|crawl|spider|headless|lighthouse|preview|facebookexternalhit|curl/|python|https?://", re.I
)
# "…; Android 14; SM-S911B Build/UP1A…) …". Firefox only says "Mobile".
_ANDROID_MODEL = re.compile(
    r"Android [\d.]+; (?!Mobile|Tablet)([A-Za-z0-9][A-Za-z0-9 ._+-]{1,28}?)(?: Build/[^;)]*)?(?:; wv)?\)"
)


def country_of(header: str | None) -> str:
    return header if header and _COUNTRY.fullmatch(header) else UNKNOWN


def device_of_app(identifier: str | None) -> str:
    return identifier if identifier and _IDENTIFIER.fullmatch(identifier) else UNKNOWN


def device_of_site(user_agent: str | None) -> str | None:
    """None for a robot. Safari never tells which iPhone it is on, and on an iPad it says that it is on a Mac."""
    if not user_agent or _ROBOT.search(user_agent):
        return None
    # In this order: a phone with Android also says "Linux", and an iPhone "like Mac OS X".
    if "iPhone" in user_agent or "iPod" in user_agent:
        return "iPhone"
    if "iPad" in user_agent:
        return "iPad"
    if "Android" in user_agent:
        model = _ANDROID_MODEL.search(user_agent)
        # Chrome writes "K" for all of them, which is too short to be one.
        return f"Android {model[1]}" if model else "Android"
    if "Windows" in user_agent:
        return "Windows"
    if "Macintosh" in user_agent:
        return "Mac"
    if "CrOS" in user_agent:
        return "Chromebook"
    return "Linux" if "Linux" in user_agent else UNKNOWN


def family_and_model(device: str) -> tuple[str, str]:
    """How a device that was counted is shown. An empty family or model: not known."""
    if device in COMPUTERS:
        return "Computer", device
    for family in ("iPhone", "iPad", "Android"):
        if device.startswith(family):
            model = device.removeprefix("Android").strip() if family == "Android" else device
            return family, MODELS.get(model, "" if model == family else model)
    # An app of the iPhone also opens on a Mac: "Mac16,1".
    return ("Computer", "Mac") if device.startswith("Mac") else (UNKNOWN, device)
