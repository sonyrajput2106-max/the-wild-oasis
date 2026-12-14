import { useState } from "react";
import { useForm } from "react-hook-form";
import { differenceInCalendarDays, format } from "date-fns";
import styled from "styled-components";
import toast from "react-hot-toast";

import Form from "../../ui/Form";
import FormRowVertical from "../../ui/FormRowVertical";
import Input from "../../ui/Input";
import Textarea from "../../ui/Textarea";
import Button from "../../ui/Button";
import Checkbox from "../../ui/Checkbox";
import SpinnerMini from "../../ui/SpinnerMini";

import DateRangeField from "./DateRangeField";
import { useCreatePublicBooking } from "./useCreatePublicBooking";
import { useUnavailableDates } from "./useUnavailableDates";
import { formatCurrency } from "../../utils/helpers";

const PriceBox = styled.div`
  background-color: var(--color-brand-50);
  color: var(--color-brand-700);
  border-radius: var(--border-radius-sm);
  padding: 1.6rem 2.4rem;
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  font-size: 1.5rem;

  & p:last-child {
    font-weight: 600;
    font-size: 1.7rem;
  }
`;

function BookingForm({ link, token, onSuccess }) {
  const [range, setRange] = useState();
  const [hasBreakfast, setHasBreakfast] = useState(false);

  const { createBooking, isCreating } = useCreatePublicBooking();
  const { unavailableDates } = useUnavailableDates(link.cabinId);

  const { register, handleSubmit, watch, formState } = useForm({
    defaultValues: { numGuests: 1, country: "", observations: "" },
  });
  const { errors } = formState;

  const rate = link.discount > 0 ? link.discount : link.regularPrice;
  const nights =
    range?.from && range?.to ? differenceInCalendarDays(range.to, range.from) : 0;
  const numGuests = Number(watch("numGuests")) || 0;

  const cabinPrice = nights * rate;
  const breakfastPrice = hasBreakfast
    ? nights * numGuests * link.breakfastPrice
    : 0;
  const totalPrice = cabinPrice + breakfastPrice;

  function onSubmit(data) {
    if (!range?.from || !range?.to) {
      toast.error("Please choose your arrival and departure dates");
      return;
    }

    if (nights < link.minBookingLength) {
      toast.error(`The minimum stay is ${link.minBookingLength} nights`);
      return;
    }

    if (nights > link.maxBookingLength) {
      toast.error(`The maximum stay is ${link.maxBookingLength} nights`);
      return;
    }

    createBooking(
      {
        p_token: token,
        p_full_name: data.fullName,
        p_email: data.email,
        p_national_id: data.nationalID,
        p_country: data.country,
        p_country_flag: null,
        p_num_guests: Number(data.numGuests),
        p_start_date: format(range.from, "yyyy-MM-dd"),
        p_end_date: format(range.to, "yyyy-MM-dd"),
        p_has_breakfast: hasBreakfast,
        p_observations: data.observations || null,
      },
      {
        onSuccess: (bookingId) => onSuccess(bookingId),
      },
    );
  }

  return (
    <Form onSubmit={handleSubmit(onSubmit)}>
      <FormRowVertical label="Your full name">
        <Input
          id="fullName"
          disabled={isCreating}
          {...register("fullName", { required: "This field is required" })}
        />
        {errors?.fullName?.message && (
          <span style={{ color: "var(--color-red-700)", fontSize: "1.4rem" }}>
            {errors.fullName.message}
          </span>
        )}
      </FormRowVertical>

      <FormRowVertical label="Email address">
        <Input
          type="email"
          id="email"
          autoComplete="email"
          disabled={isCreating}
          {...register("email", {
            required: "This field is required",
            pattern: {
              value: /^[^@\s]+@[^@\s]+\.[^@\s]+$/,
              message: "Please enter a valid email address",
            },
          })}
        />
        {errors?.email?.message && (
          <span style={{ color: "var(--color-red-700)", fontSize: "1.4rem" }}>
            {errors.email.message}
          </span>
        )}
      </FormRowVertical>

      <FormRowVertical label="National ID">
        <Input
          id="nationalID"
          disabled={isCreating}
          {...register("nationalID", { required: "This field is required" })}
        />
        {errors?.nationalID?.message && (
          <span style={{ color: "var(--color-red-700)", fontSize: "1.4rem" }}>
            {errors.nationalID.message}
          </span>
        )}
      </FormRowVertical>

      <FormRowVertical label="Country">
        <Input
          id="country"
          disabled={isCreating}
          {...register("country", { required: "This field is required" })}
        />
        {errors?.country?.message && (
          <span style={{ color: "var(--color-red-700)", fontSize: "1.4rem" }}>
            {errors.country.message}
          </span>
        )}
      </FormRowVertical>

      <FormRowVertical label={`Number of guests (max ${link.maxCapacity})`}>
        <Input
          type="number"
          id="numGuests"
          min={1}
          max={link.maxCapacity}
          disabled={isCreating}
          {...register("numGuests", {
            required: "This field is required",
            min: { value: 1, message: "At least one guest is needed" },
            max: {
              value: link.maxCapacity,
              message: `This cabin fits up to ${link.maxCapacity} guests`,
            },
          })}
        />
        {errors?.numGuests?.message && (
          <span style={{ color: "var(--color-red-700)", fontSize: "1.4rem" }}>
            {errors.numGuests.message}
          </span>
        )}
      </FormRowVertical>

      <FormRowVertical
        label={`Dates (minimum ${link.minBookingLength} nights)`}
      >
        <DateRangeField
          value={range}
          onChange={setRange}
          unavailable={unavailableDates}
        />
      </FormRowVertical>

      <FormRowVertical>
        <Checkbox
          id="breakfast"
          checked={hasBreakfast}
          onChange={() => setHasBreakfast((add) => !add)}
          disabled={isCreating}
        >
          Add breakfast for {formatCurrency(link.breakfastPrice)} per guest, per
          night
        </Checkbox>
      </FormRowVertical>

      <FormRowVertical label="Anything we should know? (optional)">
        <Textarea
          id="observations"
          disabled={isCreating}
          {...register("observations")}
        />
      </FormRowVertical>

      <FormRowVertical>
        <PriceBox>
          <p>
            {nights} {nights === 1 ? "night" : "nights"} &times;{" "}
            {formatCurrency(rate)}
            {hasBreakfast &&
              ` + breakfast ${formatCurrency(
                link.breakfastPrice * numGuests,
              )} per night`}
          </p>
          <p>Estimated total: {formatCurrency(totalPrice)}</p>
        </PriceBox>
      </FormRowVertical>

      <FormRowVertical>
        <Button size="large" disabled={isCreating}>
          {!isCreating ? "Request booking" : <SpinnerMini />}
        </Button>
      </FormRowVertical>
    </Form>
  );
}

export default BookingForm;
