interface LiquidGlassSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel: string;
  disabled?: boolean;
}

/**
 * Clean Solid Settings Toggle Switch
 * - ON: Solid Emerald Green accent track (#059669)
 * - OFF: Cool Slate solid track (#CBD5E1)
 * - Thumb: Crisp pure white circular thumb with subtle shadow
 * - Accessible 44px touch target wrapper
 */
export function LiquidGlassSwitch({
  checked,
  onChange,
  ariaLabel,
  disabled = false,
}: LiquidGlassSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="group inline-flex min-h-[44px] min-w-[58px] shrink-0 cursor-pointer items-center justify-end focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span
        className={`relative inline-flex h-[32px] w-[54px] items-center rounded-full p-[4px] transition-colors duration-200 ${
          checked ? 'bg-[#059669]' : 'bg-[#CBD5E1]'
        }`}
      >
        <span
          aria-hidden="true"
          className={`h-[24px] w-[24px] rounded-full bg-white shadow-[0_2px_6px_rgba(15,23,42,0.18)] transition-transform duration-200 ease-out group-active:scale-[0.94] ${
            checked ? 'translate-x-[22px]' : 'translate-x-0'
          }`}
        />
      </span>
    </button>
  );
}
