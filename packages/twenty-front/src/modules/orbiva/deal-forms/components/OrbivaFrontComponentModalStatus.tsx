import { styled } from '@linaria/react';
import { Loader } from 'twenty-ui/primitives/feedback';
import { themeCssVariables } from 'twenty-ui/theme';

// Fills the modal frame (its 240px minimum) while the app form loads, or when it could not.
const StyledStatus = styled.div`
  align-items: center;
  box-sizing: border-box;
  color: ${themeCssVariables.font.color.secondary};
  display: flex;
  flex-direction: column;
  font-size: ${themeCssVariables.font.size.md};
  gap: ${themeCssVariables.spacing[3]};
  justify-content: center;
  min-block-size: 240px;
  padding: ${themeCssVariables.spacing[6]};
  text-align: center;
`;

const StyledHint = styled.span`
  color: ${themeCssVariables.font.color.tertiary};
  font-size: ${themeCssVariables.font.size.sm};
`;

type OrbivaFrontComponentModalStatusProps = {
  status: 'loading' | 'failed';
};

export const OrbivaFrontComponentModalStatus = ({
  status,
}: OrbivaFrontComponentModalStatusProps) =>
  status === 'loading' ? (
    <StyledStatus role="status">
      <Loader />
      <span>Carregando formulário…</span>
    </StyledStatus>
  ) : (
    <StyledStatus role="alert">
      <span>Não foi possível abrir o formulário.</span>
      <StyledHint>Feche esta janela e tente de novo em instantes.</StyledHint>
    </StyledStatus>
  );
