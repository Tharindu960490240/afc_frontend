import React, { useEffect, useRef, useState } from "react";
import dayjs from "dayjs";
import "dayjs/locale/en-au";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { TimePicker } from "@mui/x-date-pickers/TimePicker";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";

// Date, time and date-and-time pickers (MUI X). They are drop-in replacements for the browser's own
// <input type="date|time|datetime-local">: the value in and out is the same text
// ("2027-02-06", "09:30", "2027-02-06T09:30"), and onChange is called with { target: { value } },
// so every screen keeps working as before. Dates show as day/month/year.
const KINDS = {
  date: { Picker: DatePicker, store: "YYYY-MM-DD", format: "DD/MM/YYYY", parse: (v) => dayjs(v, "YYYY-MM-DD", true) },
  time: { Picker: TimePicker, store: "HH:mm", format: "hh:mm a", parse: (v) => dayjs(`2000-01-01T${v}`) },
  "datetime-local": { Picker: DateTimePicker, store: "YYYY-MM-DDTHH:mm", format: "DD/MM/YYYY hh:mm a", parse: (v) => dayjs(v) },
};
export const isPickerType = (t) => Boolean(KINDS[t]);

const toDay = (kind, v) => {
  if (!v) return null;
  const d = KINDS[kind].parse(String(v));
  return d.isValid() ? d : null;
};

export const PickerField = ({ kind, label, value, onChange, error, helper, id, disabled, wide, className = "", fullWidth = true, sx, inputProps = {}, required, name }) => {
  const { Picker, store, format } = KINDS[kind];
  const [inner, setInner] = useState(() => toDay(kind, value));
  const emitted = useRef(value || "");

  // follow the parent when it changes the value (a different record, a reset), but not echo our own change
  useEffect(() => {
    if ((value || "") !== emitted.current) {
      emitted.current = value || "";
      setInner(toDay(kind, value));
    }
  }, [value, kind]);

  const change = (d) => {
    setInner(d);
    const text = d && d.isValid() ? d.format(store) : "";
    // a half-typed date is kept in the box but not sent on until it is complete
    if (d && !d.isValid()) return;
    emitted.current = text;
    if (onChange) onChange({ target: { value: text, id, name } });
  };

  const min = inputProps.min && kind === "date" ? dayjs(inputProps.min) : undefined;
  const max = inputProps.max && kind === "date" ? dayjs(inputProps.max) : undefined;
  const extra = kind === "date" ? { minDate: min, maxDate: max } : { ampm: true };

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en-au">
      <Picker
        label={label}
        value={inner}
        onChange={change}
        format={format}
        disabled={disabled}
        {...extra}
        slotProps={{
          textField: {
            id, size: "small", fullWidth, required, name, error: Boolean(error), helperText: error || helper || undefined,
            className: `${wide ? "is-wide " : ""}${className}`.trim() || undefined, sx,
          },
          popper: { disablePortal: false },
          actionBar: { actions: ["clear", "today", "accept"] },
        }}
      />
    </LocalizationProvider>
  );
};
