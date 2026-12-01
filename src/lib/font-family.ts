export const FONT_FAMILY_OPTIONS = [
	{ value: "sans", label: "Sans-serif" },
	{ value: "serif", label: "Serif" },
	{ value: "mono", label: "Monospace" },
] as const;

export type FontFamily = (typeof FONT_FAMILY_OPTIONS)[number]["value"];

const STORAGE_KEY = "font-family";

/** Sets the selected font family and saves it in this browser. */
export function setFontFamily(fontFamily: FontFamily) {
	document.documentElement.dataset.fontFamily = fontFamily;
	try {
		localStorage.setItem(STORAGE_KEY, fontFamily);
	} catch {
		// The selection remains active for this visit if storage is unavailable.
	}
}

/** Reads the saved font family, defaulting to sans-serif. */
export function getSavedFontFamily(): FontFamily {
	try {
		const saved = localStorage.getItem(STORAGE_KEY);
		if (saved === "sans" || saved === "serif" || saved === "mono") return saved;
	} catch {
		// Use the default when storage is unavailable.
	}
	return "sans";
}

/** Applies the saved font before hydration to avoid a visible layout shift. */
export const FONT_FAMILY_SCRIPT = `try{var f=localStorage.getItem(${JSON.stringify(STORAGE_KEY)});if(f==="sans"||f==="serif"||f==="mono")document.documentElement.dataset.fontFamily=f}catch(e){}`;
