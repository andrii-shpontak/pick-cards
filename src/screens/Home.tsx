import { uk } from '../i18n/uk';
import styles from './Home.module.css';

export function Home() {
  return (
    <main className={styles.home}>
      <header className={styles.top}>
        <div className={styles.logo}>
          П<b>і</b>к
        </div>
      </header>
      <section className={styles.empty}>
        <h1 className={styles.title}>{uk.home.emptyTitle}</h1>
        <p className={styles.text}>{uk.home.emptyText}</p>
      </section>
    </main>
  );
}
