import { useEffect, useState } from 'react';

export function useRealDate(): Date {
  const [today, setToday] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => {
      const now = new Date();
      setToday((prev) =>
        prev.getFullYear() === now.getFullYear() &&
        prev.getMonth() === now.getMonth() &&
        prev.getDate() === now.getDate()
          ? prev
          : now
      );
    }, 30_000);

    return () => window.clearInterval(id);
  }, []);

  return today;
}
