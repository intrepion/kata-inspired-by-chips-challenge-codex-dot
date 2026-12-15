import path from "node:path";
import { createInstrumenter } from "istanbul-lib-instrument";
import { scope, instrumentOptions } from "./scope.mjs";

export default {
  plugins: [{
    name: "lantern-vault-authored-coverage",
    enforce: "pre",
    transform(code, id) {
      const name = path.relative(process.cwd(), id).split(path.sep).join("/");
      if (!scope.includes(name)) return;
      return { code: createInstrumenter(instrumentOptions).instrumentSync(code, name), map: null };
    },
  }],
};
