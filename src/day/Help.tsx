import { HELP } from "./questions";
import { Icon } from "./parts/icons";

/** Short questions, one open at a time. */
export function Help({ signedIn }: { signedIn: boolean }) {
  return HELP.filter((group) => signedIn || !group.signedIn).map(({ about, questions }) => (
    <section key={about}>
      <h3>{about}</h3>
      {questions.map(({ ask, answer }) => (
        <details key={ask} className="ask" name="help">
          <summary>
            {ask}
            <Icon name="next" size={16} />
          </summary>
          <p>{answer}</p>
        </details>
      ))}
    </section>
  ));
}
