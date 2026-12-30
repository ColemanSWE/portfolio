import { daysSinceStart } from '../../../lib/portfolio-data';
import Uptime from '../Uptime';
import { LuluStamp } from '../LocalDetails';

export default function Footer() {
  return (
    <footer className="gut">
      <span>
        © 2019–{new Date().getFullYear()} Coleman Rose · uptime
        <Uptime initial={daysSinceStart()} /> days · <span title="Several known issues.">no known issues*</span>
      </span>
      <div className="b88s">
        <div className="b88">
          MADE IN
          <br />
          HELSINKI
        </div>
        <div className="b88 h">
          WEBGL
          <br />
          INSIDE
        </div>
        <LuluStamp />
      </div>
    </footer>
  );
}
