/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect } from "chai";
import path from "path";
import { SinonStub, stub } from "sinon";
import * as basicCompilation from "../../../src/frameworks/shared/buildBasicCompilation";
import { FoundryProject } from "../../../src/frameworks/Foundry/FoundryProject";
import { ServerState } from "../../../src/types";
import * as operatingSystem from "../../../src/utils/operatingSystem";
import { toUnixStyle } from "../../../src/utils";

describe("FoundryProject", function () {
  let project: FoundryProject;
  const serverStateMock = {
    logger: {},
  } as ServerState;

  beforeEach(async () => {
    project = new FoundryProject(
      serverStateMock,
      path.join(__dirname, "test_project"),
      path.join(__dirname, "test_project", "foundry.toml")
    );
  });

  describe("resolveImportPath", function () {
    it("resolves relative imports", async () => {
      const foundImport = await project.resolveImportPath(
        path.join(project.basePath, "src", "A.sol"),
        "./B.sol"
      );
      const notFoundImport = await project.resolveImportPath(
        path.join(project.basePath, "src", "A.sol"),
        "./C.sol"
      );
      expect(foundImport).to.eq(
        toUnixStyle(path.join(project.basePath, "src", "B.sol"))
      );
      expect(notFoundImport).to.eq(undefined);
    });

    it("resolves root imports", async () => {
      const importFromSameLevel = await project.resolveImportPath(
        path.join(project.basePath, "src", "nested", "D.sol"),
        "nested/E.sol"
      );
      const importFromParent = await project.resolveImportPath(
        path.join(project.basePath, "src", "nested", "D.sol"),
        "src/A.sol"
      );
      const importFromLib = await project.resolveImportPath(
        path.join(project.basePath, "src", "nested", "D.sol"),
        "lib/C.sol"
      );
      const illegalImport = await project.resolveImportPath(
        path.join(project.basePath, "src", "A.sol"),
        "foundry/Illegal.sol"
      );

      expect(importFromSameLevel).to.eq(
        toUnixStyle(path.join(project.basePath, "src", "nested", "E.sol"))
      );
      expect(importFromParent).to.eq(
        toUnixStyle(path.join(project.basePath, "src", "A.sol"))
      );
      expect(importFromLib).to.eq(
        toUnixStyle(path.join(project.basePath, "lib", "C.sol"))
      );
      expect(illegalImport).to.eq(undefined);
    });
  });

  describe("fileBelongs", function () {
    let runCmdStub: SinonStub;

    function stubForge(config: object) {
      runCmdStub = stub(operatingSystem, "runCmd").callsFake(async (cmd) => {
        if (cmd.endsWith("config --json")) {
          return JSON.stringify(config);
        }
        return "";
      });
    }

    afterEach(() => {
      runCmdStub.restore();
    });

    it("claims files under the configured libs", async () => {
      stubForge({
        src: "src",
        test: "test",
        script: "script",
        libs: ["dependencies"],
      });
      await project.initialize();

      const dependencyFile = path.join(
        project.basePath,
        "dependencies",
        "pkg-1.0.0",
        "A.sol"
      );
      expect(await project.fileBelongs(dependencyFile)).to.deep.eq({
        belongs: true,
        isLocal: false,
      });
      expect(
        (await project.fileBelongs(path.join(project.basePath, "lib", "C.sol")))
          .belongs
      ).to.eq(false);
    });

    it("falls back to lib when libs is not set", async () => {
      stubForge({ src: "src", test: "test", script: "script" });
      await project.initialize();

      expect(
        (await project.fileBelongs(path.join(project.basePath, "lib", "C.sol")))
          .belongs
      ).to.eq(true);
    });
  });

  describe("buildCompilation", function () {
    it("replaces absolute paths provided by buildBasicCompilation with root-relative paths", async () => {
      const sourceUri = path.join(project.basePath, "src", "A.sol");

      stub(basicCompilation, "buildBasicCompilation").resolves({
        input: {
          sources: {
            [sourceUri]: { content: "" },
          },
          settings: {},
        },
      } as any);

      const compilation = await project.buildCompilation(sourceUri, []);
      expect(compilation.input.sources).to.deep.eq({
        [path.join("src", "A.sol")]: { content: "" },
      });
    });
  });
});
