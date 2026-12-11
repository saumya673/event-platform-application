import { FieldError } from "@/components/ui/field-error";

type PhoneInputProps = {
  name: string;
  label: string;
  defaultValue?: string;
  errors?: string[];
};

export function PhoneInput({
  name,
  label,
  defaultValue,
  errors,
}: PhoneInputProps) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={name}>{label}</label>
      <div className="flex">
        <span className="rounded-l-md border border-r-0 border-gray-300 bg-gray-50 px-3 py-2 text-gray-600">
          +91
        </span>
        <input
          id={name}
          name={name}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          pattern="[0-9]{10}"
          maxLength={10}
          placeholder="10-digit number"
          title="Enter a 10-digit phone number"
          required
          defaultValue={defaultValue}
          className="w-full rounded-r-md border border-gray-300 px-3 py-2"
        />
      </div>
      <FieldError messages={errors} />
    </div>
  );
}
