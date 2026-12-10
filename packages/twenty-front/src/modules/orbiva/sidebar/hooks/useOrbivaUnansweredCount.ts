import { gql } from '@apollo/client';
import { useQuery } from '@apollo/client/react';

import { useApolloCoreClient } from '@/object-metadata/hooks/useApolloCoreClient';
import { useObjectMetadataItems } from '@/object-metadata/hooks/useObjectMetadataItems';

// Same definition as the orbiva-whatsapp route behind the Início card and the "Sem resposta"
// tab of Conversas: conversations with awaitingReply = true. Read through the core GraphQL API
// with the user's own permissions; no new endpoint. The route also checks the orbiva-base module
// switch, which a non-admin user cannot read; conversations only wait for a reply while the
// module runs, so the count alone is used here.
const ORBIVA_UNANSWERED_CONVERSATIONS = gql`
  query OrbivaUnansweredConversations {
    whatsappConversations(filter: { awaitingReply: { eq: true } }, first: 1) {
      totalCount
    }
  }
`;

type OrbivaUnansweredConversationsResult = {
  whatsappConversations?: { totalCount?: number };
};

// ponytail: polls every minute; a realtime count would need the app to publish events.
const POLL_INTERVAL_MS = 60_000;

const hasField = (
  objectMetadataItems: { nameSingular: string; fields: { name: string }[] }[],
  nameSingular: string,
  fieldName: string,
) =>
  objectMetadataItems.some(
    (item) =>
      item.nameSingular === nameSingular &&
      item.fields.some((field) => field.name === fieldName),
  );

// null when the WhatsApp app is not installed, the user cannot read the conversations, or the
// count is not known yet.
export const useOrbivaUnansweredCount = (): number | null => {
  const apolloCoreClient = useApolloCoreClient();
  const { objectMetadataItems } = useObjectMetadataItems();

  const isAvailable = hasField(
    objectMetadataItems,
    'whatsappConversation',
    'awaitingReply',
  );

  const { data, error } = useQuery<OrbivaUnansweredConversationsResult>(
    ORBIVA_UNANSWERED_CONVERSATIONS,
    {
      client: apolloCoreClient,
      skip: !isAvailable,
      pollInterval: POLL_INTERVAL_MS,
    },
  );

  const count = data?.whatsappConversations?.totalCount;

  if (!isAvailable || error !== undefined) {
    return null;
  }

  return typeof count === 'number' ? count : null;
};
