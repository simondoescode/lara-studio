import {Avatar} from '@mui/material';
import {hslToRgb,rgbToHex} from '@mui/material/styles';

/** A plugin’s icon, or its initial on a colour that always belongs to that name. */
export function PluginBadge({ name, icon, size = 28 }) {
    if (icon) return <img src={icon} alt="" width={size} height={size} className="studio-plugin-icon" loading="lazy" decoding="async" />;
    let hash = 2166136261;
    for (const letter of name.normalize('NFC').toLowerCase()) {
        hash = Math.imul(hash ^ letter.codePointAt(0), 16777619);
    }
    const hue = (hash >>> 0) % 360;
    const saturation = 52 + ((hash >>> 8) % 12);
    const background = rgbToHex(hslToRgb(`hsl(${hue}, ${saturation}%, 76%)`));
    const initial = Array.from(name)[0]?.toUpperCase();
    return <Avatar aria-hidden="true" variant="rounded" sx={{
        width: size, height: size, flexShrink: 0, borderRadius: 1.5,
        bgcolor: background, color: '#23312c', fontSize: size * 0.5, fontWeight: 700,
    }}>{initial}</Avatar>;
}
