import { useState } from "react";
import { useParams } from "react-router-dom";
import styled from "styled-components";

import Logo from "../ui/Logo";
import Heading from "../ui/Heading";
import Spinner from "../ui/Spinner";
import BookingForm from "../features/public-booking/BookingForm";
import { useBookingLink } from "../features/public-booking/useBookingLink";
import { formatCurrency } from "../utils/helpers";

const Page = styled.main`
  min-height: 100vh;
  display: grid;
  grid-template-columns: minmax(0, 112rem);
  align-content: center;
  justify-content: center;
  gap: 2.4rem;
  padding: 4rem 2rem;
  background-color: var(--color-grey-50);
`;

// Outer card: cabin picture on the left, form fields on the right.
const Card = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 2.4rem;
  padding: 2.4rem;
  background-color: var(--color-grey-0);
  border: 1px solid var(--color-grey-100);
  border-radius: var(--border-radius-lg);
  box-shadow: var(--shadow-md);

  @media (max-width: 900px) {
    grid-template-columns: minmax(0, 1fr);
    padding: 1.6rem;
  }
`;

const CabinPanel = styled.div`
  display: flex;
  flex-direction: column;
  background-color: var(--color-grey-50);
  border: 1px solid var(--color-grey-100);
  border-radius: var(--border-radius-md);
  overflow: hidden;
`;

const Img = styled.img`
  display: block;
  width: 100%;
  flex: 1;
  min-height: 34rem;
  object-fit: cover;
`;

const FormPanel = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 0.8rem;

  & form {
    padding: 0;
    border: none;
    background: none;
  }
`;

const Summary = styled.div`
  padding: 2.4rem;
  display: flex;
  flex-direction: column;
  gap: 0.8rem;

  & span {
    color: var(--color-grey-500);
    font-size: 1.4rem;
  }
`;

const Message = styled.div`
  background-color: var(--color-grey-0);
  border: 1px solid var(--color-grey-100);
  border-radius: var(--border-radius-md);
  padding: 4rem;
  text-align: center;
  color: var(--color-grey-600);
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
`;

function PublicBooking() {
  const { token } = useParams();
  const { isLoading, link, error } = useBookingLink(token);
  const [bookingId, setBookingId] = useState(null);

  if (isLoading)
    return (
      <Page>
        <Spinner />
      </Page>
    );

  if (error || !link)
    return (
      <Page>
        <Logo />
        <Message>
          <Heading as="h2">This link is not valid</Heading>
          <p>
            The booking link is unknown, has expired or has already been used.
            Please ask us for a new one.
          </p>
        </Message>
      </Page>
    );

  if (bookingId)
    return (
      <Page>
        <Logo />
        <Message>
          <Heading as="h2">Thank you! Your request is received.</Heading>
          <p>
            Your booking number is <strong>#{bookingId}</strong>.
          </p>
          <p>
            We will contact you at your email address to confirm. You pay at the
            property.
          </p>
        </Message>
      </Page>
    );

  return (
    <Page>
      <Logo />
      <Card>
        <CabinPanel>
          <Img src={link.image} alt={link.name} />
          <Summary>
            <Heading as="h2">{link.name}</Heading>
            <span>{link.description}</span>
            <span>
              {formatCurrency(
                link.discount > 0 ? link.discount : link.regularPrice,
              )}{" "}
              per night &bull; fits up to {link.maxCapacity} guests
            </span>
          </Summary>
        </CabinPanel>

        <FormPanel>
          <BookingForm
            link={link}
            token={token}
            onSuccess={(id) => setBookingId(id)}
          />
        </FormPanel>
      </Card>
    </Page>
  );
}

export default PublicBooking;
