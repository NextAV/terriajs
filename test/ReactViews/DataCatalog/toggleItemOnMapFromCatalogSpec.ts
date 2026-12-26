import { runInAction } from "mobx";
import { DataSourceAction } from "../../../lib/Core/AnalyticEvents/analyticEvents";
import ReferenceMixin from "../../../lib/ModelMixins/ReferenceMixin";
import CommonStrata from "../../../lib/Models/Definition/CommonStrata";
import CreateModel from "../../../lib/Models/Definition/CreateModel";
import { BaseModel } from "../../../lib/Models/Definition/Model";
import Terria from "../../../lib/Models/Terria";
import ViewState from "../../../lib/ReactViewModels/ViewState";
import toggleItemOnMapFromCatalog, {
  Op
} from "../../../lib/ReactViews/DataCatalog/toggleItemOnMapFromCatalog";
import ReferenceTraits from "../../../lib/Traits/TraitsClasses/ReferenceTraits";
import SimpleCatalogItem from "../../Helpers/SimpleCatalogItem";

class LayerThatCannotLoad extends SimpleCatalogItem {
  protected forceLoadMapItems(): Promise<void> {
    return Promise.reject(new Error("cannot load"));
  }
}

class ReferenceToHiddenLayer extends ReferenceMixin(
  CreateModel(ReferenceTraits)
) {
  protected async forceLoadReference() {
    const layer = new SimpleCatalogItem(this.uniqueId, this.terria, this);
    runInAction(() => layer.setTrait(CommonStrata.definition, "show", false));
    return layer;
  }
}

describe("toggleItemOnMapFromCatalog", function () {
  let terria: Terria;
  let viewState: ViewState;

  const toggle = (item: BaseModel) =>
    toggleItemOnMapFromCatalog(viewState, item, true, {
      [Op.Add]: DataSourceAction.addFromCatalogue,
      [Op.Remove]: DataSourceAction.removeFromCatalogue
    });

  const setShow = (item: SimpleCatalogItem, stratum: string, show: boolean) =>
    runInAction(() => item.setTrait(stratum, "show", show));

  beforeEach(function () {
    terria = new Terria({ baseUrl: "./" });
    viewState = new ViewState({ terria, catalogSearchProvider: undefined });
  });

  it("switches on a layer that is configured with `show: false`", async function () {
    const item = new SimpleCatalogItem("layer", terria);
    setShow(item, CommonStrata.definition, false);

    await toggle(item);

    expect(terria.workbench.contains(item)).toBe(true);
    expect(item.show).toBe(true);
  });

  it("switches on the layer a reference points to", async function () {
    const reference = new ReferenceToHiddenLayer("reference", terria);

    await toggle(reference);

    const layer = reference.target as SimpleCatalogItem;
    expect(terria.workbench.items[0]).toBe(layer);
    expect(layer.show).toBe(true);
  });

  it("switches the layer on again when it is removed and added again", async function () {
    const item = new SimpleCatalogItem("layer", terria);
    setShow(item, CommonStrata.definition, false);

    await toggle(item);
    // The user switches it off in the workbench, removes it and adds it again
    setShow(item, CommonStrata.user, false);
    await toggle(item);
    expect(terria.workbench.contains(item)).toBe(false);
    expect(item.show).toBe(false);

    await toggle(item);
    expect(terria.workbench.contains(item)).toBe(true);
    expect(item.show).toBe(true);
  });

  it("switches nothing on when the layer cannot be added", async function () {
    const item = new LayerThatCannotLoad("layer", terria);
    setShow(item, CommonStrata.definition, false);

    await toggle(item);

    expect(terria.workbench.contains(item)).toBe(false);
    expect(item.show).toBe(false);
    expect(item.getTrait(CommonStrata.user, "show")).toBeUndefined();
  });

  it("does not write to a layer that is already on", async function () {
    const unset = new SimpleCatalogItem("unset", terria);
    const shown = new SimpleCatalogItem("shown", terria);
    setShow(shown, CommonStrata.definition, true);

    for (const item of [unset, shown]) {
      await toggle(item);
      expect(terria.workbench.contains(item)).toBe(true);
      expect(item.show).toBe(true);
      expect(item.getTrait(CommonStrata.user, "show")).toBeUndefined();
    }
  });
});
