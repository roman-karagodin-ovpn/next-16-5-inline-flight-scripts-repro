import Counter from "./counter";

/** Number of table rows. The default yields a Flight payload of about 8 MB;
 * set ROWS (at build time and for `next start`) to try other sizes. */
const ROWS = Number(process.env.ROWS ?? 10000);

const WORDS =
  "the quick brown fox jumps over the lazy dog and keeps running through the field".split(
    " ",
  );

/** A large tree rendered entirely by Server Components, plus one small Client Component. */
export default function BigTable({ title }: { title: string }) {
  return (
    <main>
      <h1>{title}</h1>
      <Counter />
      <table>
        <tbody>
          {Array.from({ length: ROWS }, (_, row) => (
            <tr key={row}>
              {[0, 1, 2, 3].map((cell) => (
                <td key={cell} data-row={row} data-cell={cell}>
                  <p className="cell-text">
                    {WORDS.slice(cell, cell + 6 + (row % 5)).join(" ")} {row}
                  </p>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
