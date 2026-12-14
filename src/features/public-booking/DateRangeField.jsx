import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import styled from "styled-components";
import { eachDayOfInterval, format, subDays } from "date-fns";

const Box = styled.div`
  background-color: var(--color-grey-0);
  border: 1px solid var(--color-grey-200);
  border-radius: var(--border-radius-md);
  padding: 1.6rem;
  display: flex;
  justify-content: center;

  .rdp-root {
    --rdp-accent-color: var(--color-brand-600);
    --rdp-accent-background-color: var(--color-brand-100);
    color: var(--color-grey-700);
  }
`;

const Hint = styled.p`
  font-size: 1.3rem;
  color: var(--color-grey-500);
  text-align: center;
`;

// A day is taken when it sits inside a booked range. The departure day of a
// booking is free for the next guest, so it is not disabled.
function getBookedDays(unavailable) {
  return unavailable.flatMap(({ startDate, endDate }) => {
    const start = new Date(startDate);
    const end = new Date(endDate);

    if (end <= start) return [start];
    return eachDayOfInterval({ start, end: subDays(end, 1) });
  });
}

function DateRangeField({ value, onChange, unavailable = [] }) {
  const bookedDays = getBookedDays(unavailable);

  return (
    <Box>
      <div>
        <DayPicker
          mode="range"
          selected={value}
          onSelect={onChange}
          disabled={[{ before: new Date() }, ...bookedDays]}
          excludeDisabled
          startMonth={new Date()}
          numberOfMonths={1}
        />
        {value?.from && value?.to && (
          <Hint>
            {format(value.from, "MMM dd yyyy")} &mdash;{" "}
            {format(value.to, "MMM dd yyyy")}
          </Hint>
        )}
      </div>
    </Box>
  );
}

export default DateRangeField;
