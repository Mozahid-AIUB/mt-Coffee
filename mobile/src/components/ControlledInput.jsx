import { Controller } from "react-hook-form";

import FormInput from "./FormInput";

/**
 * FormInput wired to react-hook-form.
 *
 * TextInput is not a DOM input, so it cannot be registered with register();
 * Controller is the supported way to bind one. Going through it also keeps
 * resets and setValue in sync with what is on screen, which a bare
 * onChangeText handler does not.
 *
 * `inputRef` is for the screen's own use — moving focus to the next field on
 * submit. It is kept separate from the ref Controller needs for focusing the
 * first field that failed validation, and both are attached.
 */
export default function ControlledInput({ control, name, inputRef, ...props }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({
        field: { value, onChange, onBlur, ref: fieldRef },
        fieldState: { error },
      }) => (
        <FormInput
          ref={(node) => {
            fieldRef(node);
            if (inputRef) inputRef.current = node;
          }}
          value={value}
          onChangeText={onChange}
          onBlur={onBlur}
          error={error?.message}
          {...props}
        />
      )}
    />
  );
}
