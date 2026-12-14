import { useState } from "react";
import styled from "styled-components";
import toast from "react-hot-toast";
import { format, isBefore, parseISO } from "date-fns";

import Heading from "../ui/Heading";
import Row from "../ui/Row";
import Form from "../ui/Form";
import FormRow from "../ui/FormRow";
import Select from "../ui/Select";
import Button from "../ui/Button";
import Spinner from "../ui/Spinner";
import { useCabins } from "../features/cabins/useCabins";
import { useBookingLinks } from "../features/bookings/useBookingLinks";
import { useCreateBookingLink } from "../features/bookings/useCreateBookingLink";

const Hint = styled.p`
  font-size: 1.4rem;
  color: var(--color-grey-500);
  max-width: 70rem;
  line-height: 1.5;
`;

const LinkBox = styled.div`
  background-color: var(--color-brand-50);
  border: 1px solid var(--color-brand-100);
  border-radius: var(--border-radius-md);
  padding: 2.4rem;
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
  align-items: flex-start;
  color: var(--color-brand-700);
`;

const Url = styled.p`
  font-size: 1.5rem;
  word-break: break-all;
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  background-color: var(--color-grey-0);
  border: 1px solid var(--color-grey-100);
  border-radius: var(--border-radius-md);
  overflow: hidden;

  th,
  td {
    text-align: left;
    padding: 1.2rem 2.4rem;
    font-size: 1.4rem;
  }

  th {
    background-color: var(--color-grey-50);
    color: var(--color-grey-600);
    font-weight: 600;
    text-transform: uppercase;
    font-size: 1.2rem;
    letter-spacing: 0.4px;
  }

  td {
    color: var(--color-grey-700);
  }

  tbody tr:not(:last-child) {
    border-bottom: 1px solid var(--color-grey-100);
  }
`;

const Status = styled.span`
  font-weight: 600;
  color: ${(props) => {
    if (props.type === "active") return "var(--color-green-700)";
    if (props.type === "used") return "var(--color-grey-500)";
    return "var(--color-red-700)";
  }};
`;

const expiryOptions = [
  { value: "1", label: "1 day" },
  { value: "3", label: "3 days" },
  { value: "7", label: "7 days" },
  { value: "14", label: "14 days" },
  { value: "30", label: "30 days" },
];

function linkStatus(link) {
  if (link.used_at) return { text: "Used", type: "used" };
  if (isBefore(parseISO(link.expires_at), new Date()))
    return { text: "Expired", type: "expired" };
  return { text: "Active", type: "active" };
}

function ShareLinks() {
  const [cabinId, setCabinId] = useState("");
  const [days, setDays] = useState("7");
  const [url, setUrl] = useState("");

  const { cabins, isLoading } = useCabins();
  const { links, isLoading: isLoadingLinks } = useBookingLinks();
  const { createLink, isCreatingLink } = useCreateBookingLink();

  function handleCopy() {
    if (!url) return;
    navigator.clipboard
      ?.writeText(url)
      .then(() => toast.success("Link copied. You can send it to the customer."))
      .catch(() => toast.error("Could not copy. Please select the link."));
  }

  function handleSubmit(e) {
    e.preventDefault();

    if (!cabinId) {
      toast.error("Please choose a cabin");
      return;
    }

    createLink(
      { cabinId: Number(cabinId), expiresInDays: Number(days) },
      {
        onSuccess: (link) => {
          const newUrl = `${window.location.origin}/book/${link.token}`;
          setUrl(newUrl);
          navigator.clipboard?.writeText(newUrl).catch(() => {});
          toast.success("Link created and copied");
        },
      },
    );
  }

  if (isLoading) return <Spinner />;

  const cabinOptions = [
    { value: "", label: "Please choose a cabin" },
    ...(cabins ?? []).map((cabin) => ({
      value: String(cabin.id),
      label: `${cabin.name} - up to ${cabin.maxCapacity} guests`,
    })),
  ];

  return (
    <>
      <Row type="horizontal">
        <Heading as="h1">Share a booking link</Heading>
      </Row>

      <Row>
        <Hint>
          Create a link, send it to your customer, and the customer can choose
          free dates and send a booking request. You do not need a booking for
          this. You will see the new booking in the Bookings page.
        </Hint>

        <Form onSubmit={handleSubmit}>
          <FormRow label="Cabin">
            <Select
              options={cabinOptions}
              value={cabinId}
              onChange={(e) => setCabinId(e.target.value)}
              disabled={isCreatingLink}
            />
          </FormRow>

          <FormRow label="Link expires in">
            <Select
              options={expiryOptions}
              value={days}
              onChange={(e) => setDays(e.target.value)}
              disabled={isCreatingLink}
            />
          </FormRow>

          <FormRow>
            <Button disabled={isCreatingLink}>Create link</Button>
          </FormRow>
        </Form>

        {url && (
          <LinkBox>
            <Url>{url}</Url>
            <Button variation="secondary" onClick={handleCopy}>
              Copy link again
            </Button>
          </LinkBox>
        )}

        <Heading as="h2">Links you made</Heading>

        {isLoadingLinks ? (
          <Spinner />
        ) : !links?.length ? (
          <Hint>You have not made a link yet.</Hint>
        ) : (
          <Table>
            <thead>
              <tr>
                <th>Cabin</th>
                <th>Created</th>
                <th>Expires</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {links.map((link) => {
                const status = linkStatus(link);
                const cabinName =
                  cabins?.find((cabin) => cabin.id === link.cabinId)?.name ??
                  `Cabin ${link.cabinId}`;

                return (
                  <tr key={link.id}>
                    <td>{cabinName}</td>
                    <td>{format(parseISO(link.created_at), "dd MMM yyyy")}</td>
                    <td>{format(parseISO(link.expires_at), "dd MMM yyyy")}</td>
                    <td>
                      <Status type={status.type}>{status.text}</Status>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Row>
    </>
  );
}

export default ShareLinks;
