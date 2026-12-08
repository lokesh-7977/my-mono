"use client";

import type { ReactNode } from "react";
import { Controller, type Control, type FieldPath, type FieldPathValue, type FieldValues } from "react-hook-form";

interface FormFieldProps<TValues extends FieldValues, TName extends FieldPath<TValues>> {
  control: Control<TValues>;
  name: TName;
  /**
   * Render any shared input (FormInput, FormSelect, FormTextArea,
   * FormMultiSelect...): they all take value, onChange and error.
   */
  children: (field: { value: FieldPathValue<TValues, TName>; onChange: (value: FieldPathValue<TValues, TName>) => void; error?: string }) => ReactNode;
}

/** Connects one react-hook-form field to a shared input, including its validation message. */
export function FormField<TValues extends FieldValues, TName extends FieldPath<TValues>>({ control, name, children }: FormFieldProps<TValues, TName>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => <>{children({ value: field.value, onChange: field.onChange, error: fieldState.error?.message })}</>}
    />
  );
}
