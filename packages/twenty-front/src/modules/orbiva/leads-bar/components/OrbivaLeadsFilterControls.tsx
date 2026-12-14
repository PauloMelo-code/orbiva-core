import { styled } from '@linaria/react';
import { useState } from 'react';
import { isDefined } from 'twenty-shared/utils';
import { IconSearch } from 'twenty-ui/icon';
import { useDebouncedCallback } from 'use-debounce';

import { currentWorkspaceMembersState } from '@/auth/states/currentWorkspaceMembersState';
import { useCreateEmptyRecordFilterFromFieldMetadataItem } from '@/object-record/record-filter/hooks/useCreateEmptyRecordFilterFromFieldMetadataItem';
import { useRemoveRecordFilter } from '@/object-record/record-filter/hooks/useRemoveRecordFilter';
import { useUpsertRecordFilter } from '@/object-record/record-filter/hooks/useUpsertRecordFilter';
import { anyFieldFilterValueComponentState } from '@/object-record/record-filter/states/anyFieldFilterValueComponentState';
import { currentRecordFiltersComponentState } from '@/object-record/record-filter/states/currentRecordFiltersComponentState';
import { useRecordIndexContextOrThrow } from '@/object-record/record-index/contexts/RecordIndexContext';
import { useOrbivaMemberRoleIds } from '@/orbiva/leads-bar/hooks/useOrbivaMemberRoleIds';
import { getOrbivaDealOwnerOptions } from '@/orbiva/leads-bar/utils/getOrbivaDealOwnerOptions';
import { useAtomComponentState } from '@/ui/utilities/state/jotai/hooks/useAtomComponentState';
import { useAtomComponentStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateValue';
import { useAtomFamilySelectorValue } from '@/ui/utilities/state/jotai/hooks/useAtomFamilySelectorValue';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useChangeView } from '@/views/hooks/useChangeView';
import { useGetCurrentViewOnly } from '@/views/hooks/useGetCurrentViewOnly';
import { viewsFromObjectMetadataItemFamilySelector } from '@/views/states/selectors/viewsFromObjectMetadataItemFamilySelector';
import { ViewType } from '@/views/types/ViewType';
import { computeViewPickerVisibleViews } from '@/views/view-picker/utils/computeViewPickerVisibleViews';

// Board controls (Leads.dc.html): label 14 muted, then a 44px control with a 3:1 border.
const StyledLabel = styled.label`
  align-items: center;
  color: var(--orbiva-muted);
  display: flex;
  font-family: var(--orbiva-font-body);
  font-size: var(--orbiva-font-size-14);
  gap: 8px;
`;

const StyledSelect = styled.select`
  background: var(--orbiva-surface);
  border: 1px solid var(--orbiva-input-border);
  border-radius: var(--orbiva-radius-control);
  color: var(--orbiva-ink);
  cursor: pointer;
  font-family: var(--orbiva-font-body);
  font-size: var(--orbiva-font-size-14);
  font-weight: 500;
  height: var(--orbiva-control-height);
  max-width: 220px;
  padding: 0 10px 0 14px;

  &:focus-visible {
    outline: 2px solid var(--orbiva-primary);
    outline-offset: 2px;
  }
`;

const StyledSearch = styled.label`
  align-items: center;
  background: var(--orbiva-surface);
  border: 1px solid var(--orbiva-input-border);
  border-radius: var(--orbiva-radius-control);
  box-sizing: border-box;
  color: var(--orbiva-muted);
  display: flex;
  gap: 8px;
  height: var(--orbiva-control-height);
  padding: 0 12px;

  &:focus-within {
    outline: 2px solid var(--orbiva-primary);
    outline-offset: 2px;
  }

  & input {
    background: transparent;
    border: 0;
    color: var(--orbiva-ink);
    font-family: var(--orbiva-font-body);
    font-size: var(--orbiva-font-size-14);
    outline: 0;
    width: 180px;
  }

  & input::placeholder {
    color: var(--orbiva-muted);
  }
`;

// "Funil": the funnel boards of Leads are the object's kanban views (the standard one by
// stage, a niche one by its own stage field); choosing one opens that view.
export const OrbivaLeadsFunnelSelect = () => {
  const { objectMetadataItem } = useRecordIndexContextOrThrow();
  const { currentView } = useGetCurrentViewOnly();
  const { changeView } = useChangeView();
  const views = useAtomFamilySelectorValue(
    viewsFromObjectMetadataItemFamilySelector,
    { objectMetadataItemId: objectMetadataItem.id },
  );
  const funnelViews = computeViewPickerVisibleViews({
    views,
    currentViewId: currentView?.id,
  }).filter((view) => view.type === ViewType.KANBAN);

  if (!isDefined(currentView) || funnelViews.length === 0) {
    return null;
  }

  return (
    <StyledLabel>
      Funil
      <StyledSelect
        value={currentView.id}
        onChange={(event) => changeView(event.target.value)}
        data-orbiva-leads-funnel
      >
        {funnelViews.map((view) => (
          <option key={view.id} value={view.id}>
            {view.name}
          </option>
        ))}
      </StyledSelect>
    </StyledLabel>
  );
};

const ALL_TEAM = '';
const OTHER_FILTER = '__other';

type RelationFilterValue = {
  selectedRecordIds?: unknown;
  isCurrentWorkspaceMemberSelected?: boolean;
};

// The one owner id of a relation filter value (a JSON object or a bare JSON array), or null.
const parseSingleOwnerId = (value: string): string | null => {
  try {
    const parsed: unknown = JSON.parse(value);
    const relationValue = parsed as RelationFilterValue | null;
    const ids: unknown = Array.isArray(parsed)
      ? parsed
      : relationValue?.isCurrentWorkspaceMemberSelected === true
        ? null
        : relationValue?.selectedRecordIds;

    return Array.isArray(ids) && ids.length === 1 && typeof ids[0] === 'string'
      ? ids[0]
      : null;
  } catch {
    return null;
  }
};

// "Responsável": a filter on the deal owner, the same record filter Twenty's "Filtro" writes
// (session only, like any unsaved filter of the view). "Toda a equipe" removes it.
export const OrbivaLeadsOwnerSelect = () => {
  const { objectMetadataItem } = useRecordIndexContextOrThrow();
  const workspaceMembers = useAtomStateValue(currentWorkspaceMembersState);
  const ownerOptions = getOrbivaDealOwnerOptions(
    workspaceMembers,
    useOrbivaMemberRoleIds(),
  );
  const currentRecordFilters = useAtomComponentStateValue(
    currentRecordFiltersComponentState,
  );
  const { upsertRecordFilter } = useUpsertRecordFilter();
  const { removeRecordFilter } = useRemoveRecordFilter();
  const { createEmptyRecordFilterFromFieldMetadataItem } =
    useCreateEmptyRecordFilterFromFieldMetadataItem();

  const ownerField = objectMetadataItem.readableFields.find(
    (field) => field.name === 'owner',
  );

  if (!isDefined(ownerField) || workspaceMembers.length === 0) {
    return null;
  }

  const ownerFilters = currentRecordFilters.filter(
    (filter) => filter.fieldMetadataId === ownerField.id,
  );
  const singleOwnerId =
    ownerFilters.length === 1 ? parseSingleOwnerId(ownerFilters[0].value) : null;
  const value =
    ownerFilters.length === 0
      ? ALL_TEAM
      : isDefined(singleOwnerId) &&
          ownerOptions.some((option) => option.id === singleOwnerId)
        ? singleOwnerId
        : OTHER_FILTER;

  const handleChange = (ownerId: string) => {
    if (ownerId === ALL_TEAM) {
      ownerFilters.forEach((filter) =>
        removeRecordFilter({ recordFilterId: filter.id }),
      );
      return;
    }

    const owner = ownerOptions.find((option) => option.id === ownerId);

    if (!isDefined(owner)) {
      return;
    }

    ownerFilters
      .slice(1)
      .forEach((filter) => removeRecordFilter({ recordFilterId: filter.id }));

    const { newRecordFilter } =
      createEmptyRecordFilterFromFieldMetadataItem(ownerField);

    upsertRecordFilter({
      ...newRecordFilter,
      id: ownerFilters[0]?.id ?? newRecordFilter.id,
      value: JSON.stringify({
        isCurrentWorkspaceMemberSelected: false,
        selectedRecordIds: [ownerId],
      }),
      displayValue: owner.label,
    });
  };

  return (
    <StyledLabel>
      Responsável
      <StyledSelect
        value={value}
        onChange={(event) => handleChange(event.target.value)}
        data-orbiva-leads-owner
      >
        <option value={ALL_TEAM}>Toda a equipe</option>
        {value === OTHER_FILTER && (
          <option value={OTHER_FILTER} disabled>
            Outro filtro
          </option>
        )}
        {ownerOptions.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </StyledSelect>
    </StyledLabel>
  );
};

const SEARCH_DEBOUNCE_MS = 300;

// "Buscar lead": the view's search-in-all-fields value, which the board query already applies.
export const OrbivaLeadsSearch = () => {
  const [anyFieldFilterValue, setAnyFieldFilterValue] = useAtomComponentState(
    anyFieldFilterValueComponentState,
  );
  const [text, setText] = useState(anyFieldFilterValue ?? '');
  const applySearch = useDebouncedCallback(
    (value: string) => setAnyFieldFilterValue(value),
    SEARCH_DEBOUNCE_MS,
  );

  return (
    <StyledSearch>
      <IconSearch size={18} stroke={1.8} aria-hidden />
      <input
        type="search"
        aria-label="Buscar lead"
        placeholder="Buscar lead"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          applySearch(event.target.value);
        }}
        data-orbiva-leads-search
      />
    </StyledSearch>
  );
};
