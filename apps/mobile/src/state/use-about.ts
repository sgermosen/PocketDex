/** The limit of the month and its sum in the money of this app store. For grown-ups only, and always with the word "about". */
import { useEffect, useState } from 'react';
import { payments, useDevice } from './index.ts';

/** One text for each amount in our cents. null = the store does not say it, or not yet: then say it in US dollars. */
export function useAbout(...cents: number[]): readonly string[] | null {
  const language = useDevice((d) => d.locale);
  // one text, so that the same amounts in a new list do not ask again
  const wanted = cents.join(' ');
  const [known, setKnown] = useState<{ language: string; texts: readonly string[] } | null>(null);
  useEffect(() => {
    let asking = true;
    void Promise.all(wanted.split(' ').map((one) => payments.about(Number(one)))).then((answers) => {
      const texts = answers.filter((one) => one !== null);
      if (asking) setKnown(texts.length === answers.length ? { language, texts } : null);
    });
    return () => {
      asking = false;
    };
  }, [wanted, language]);
  // the texts before stay for the moment until the next ones are there: a line that goes and comes makes the page jump under the finger
  return known?.language === language && known.texts.length === cents.length ? known.texts : null;
}
