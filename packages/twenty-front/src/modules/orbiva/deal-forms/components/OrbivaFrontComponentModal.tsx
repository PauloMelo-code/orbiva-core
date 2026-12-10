import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useState,
} from 'react';
import { Dialog } from 'twenty-ui/primitives/surfaces';
import { useIsMobile } from 'twenty-ui/utilities';

import { useUnmountCommand } from '@/command-menu-item/engine-command/hooks/useUnmountEngineCommand';
import { DialogInstance } from '@/ui/layout/dialog/components/DialogInstance';
import { useDialog } from '@/ui/layout/dialog/hooks/useDialog';

// The forms bring their own title, body and Cancelar / submit footer. Widths of the approved
// boards: 600px (ModalProximoPasso), 920px for the two-column ModalVenda and ModalPerdido,
// asked for with `:wide:` in the component name. Twenty's popup caps the width at the viewport
// minus its 16px gutters; phones get the full-screen popup.
const ORBIVA_FRONT_COMPONENT_MODAL_WIDTH = '600px';
const ORBIVA_FRONT_COMPONENT_WIDE_MODAL_WIDTH = '920px';
// Keeps the frame from collapsing while the component loads.
const ORBIVA_FRONT_COMPONENT_MODAL_MIN_HEIGHT = '240px';

type OrbivaFrontComponentModalProps = {
  commandMenuItemId: string;
  label: string;
  isWide: boolean;
  children: ReactNode;
};

// Centred modal over a dimmed page (the dialog traps focus). Esc and a click outside close it
// only while nothing was typed; after that only the form's Cancelar, or saving, closes it.
export const OrbivaFrontComponentModal = ({
  commandMenuItemId,
  label,
  isWide,
  children,
}: OrbivaFrontComponentModalProps) => {
  const isMobile = useIsMobile();
  const dialogId = `orbiva-front-component-modal-${commandMenuItemId}`;
  const { openDialog, closeDialog } = useDialog();
  const unmountCommand = useUnmountCommand();
  const [hasInput, setHasInput] = useState(false);
  // Focus goes back to what opened the modal (the command button) when it closes.
  const [opener] = useState(() => document.activeElement);
  // Board frame: 18px round corners (twenty-ui draws squircles otherwise, here and inside the
  // component) and the design shadow. The dimmed page uses --orbiva-overlay (orbiva-theme.css).
  const frameStyle = (
    isMobile
      ? { minBlockSize: ORBIVA_FRONT_COMPONENT_MODAL_MIN_HEIGHT }
      : {
          inlineSize: isWide
            ? ORBIVA_FRONT_COMPONENT_WIDE_MODAL_WIDTH
            : ORBIVA_FRONT_COMPONENT_MODAL_WIDTH,
          minBlockSize: ORBIVA_FRONT_COMPONENT_MODAL_MIN_HEIGHT,
          borderRadius: 'var(--orbiva-radius-modal)',
          boxShadow: 'var(--orbiva-shadow-modal)',
          '--t-corner-shape': 'round',
        }
  ) as CSSProperties;

  // The content area the modal dims and centres in (orbiva-theme.css): right of the sidebar,
  // under the page header. Measured once per opening; without a main page, the whole window.
  useEffect(() => {
    const surface = document.querySelector('[data-page-surface="main"]');
    const header = surface?.querySelector('[data-orbiva-page-header] > div');
    const root = document.documentElement.style;
    const left = surface?.getBoundingClientRect().left ?? 0;
    const top = header
      ? header.getBoundingClientRect().bottom
      : (surface?.getBoundingClientRect().top ?? 0);

    root.setProperty('--orbiva-modal-area-left', `${Math.max(0, left)}px`);
    root.setProperty('--orbiva-modal-area-top', `${Math.max(0, top)}px`);

    return () => {
      root.removeProperty('--orbiva-modal-area-left');
      root.removeProperty('--orbiva-modal-area-top');
    };
  }, []);

  useEffect(() => {
    openDialog(dialogId);

    return () => {
      closeDialog(dialogId);

      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus();
      }
    };
  }, [dialogId, opener, openDialog, closeDialog]);

  return (
    <DialogInstance
      dialogId={dialogId}
      dismissible={!hasInput}
      onClose={() => unmountCommand(commandMenuItemId)}
      renderInDocumentBody
    >
      {({ onKeyDown }) => (
        <Dialog.Popup
          onKeyDown={onKeyDown}
          onInput={() => setHasInput(true)}
          aria-label={label}
          data-globally-prevent-click-outside
          data-orbiva-modal
          size={isMobile ? 'fullscreen' : undefined}
          style={frameStyle}
        >
          {children}
        </Dialog.Popup>
      )}
    </DialogInstance>
  );
};
