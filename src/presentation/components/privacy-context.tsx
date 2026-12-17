import { createContext, createEffect, createSignal, useContext } from 'solid-js';
import type { Accessor, ParentProps } from 'solid-js';

import { formatMoney } from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';
import { MASKED_ACCOUNT, MASKED_MONEY, maskAccountNumberDisplay } from './privacy-mask';

export { maskAccountNumberDisplay } from './privacy-mask';

const STORAGE_KEY = 'finn:hide-numbers';

export type PrivacyContextValue = {
  readonly hideNumbers: Accessor<boolean>;
  readonly toggleHideNumbers: () => void;
  readonly setHideNumbers: (next: boolean) => void;
  readonly money: (minor: number, currency: Currency) => string;
  readonly mask: (value: string, placeholder?: string) => string;
  readonly accountNumber: (value: string | null | undefined) => string | null;
};

const defaultContext: PrivacyContextValue = {
  hideNumbers: () => false,
  toggleHideNumbers: () => {},
  setHideNumbers: () => {},
  money: (minor, currency) => formatMoney(minor, currency),
  mask: (value) => value,
  accountNumber: (value) => (value ? maskAccountNumberDisplay(value) : null),
};

const PrivacyContext = createContext<PrivacyContextValue>(defaultContext);

export function PrivacyProvider(props: ParentProps) {
  const [hideNumbers, setHideNumbersSignal] = createSignal(false);

  createEffect(
    () => undefined,
    () => {
      try {
        if (window.localStorage.getItem(STORAGE_KEY) === '1') {
          setHideNumbersSignal(true);
        }
      } catch {
        // Ignore storage access errors in restricted environments.
      }
    },
  );

  const setHideNumbers = (next: boolean) => {
    setHideNumbersSignal(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
    } catch {
      // Ignore storage access errors in restricted environments.
    }
  };

  const toggleHideNumbers = () => {
    setHideNumbers(!hideNumbers());
  };

  const value: PrivacyContextValue = {
    hideNumbers,
    toggleHideNumbers,
    setHideNumbers,
    money: (minor, currency) => (hideNumbers() ? MASKED_MONEY : formatMoney(minor, currency)),
    mask: (text, placeholder = MASKED_MONEY) => (hideNumbers() ? placeholder : text),
    accountNumber: (raw) => {
      if (!raw) {
        return null;
      }
      return hideNumbers() ? MASKED_ACCOUNT : maskAccountNumberDisplay(raw);
    },
  };

  return <PrivacyContext value={value}>{props.children}</PrivacyContext>;
}

export const usePrivacy = () => useContext(PrivacyContext);
