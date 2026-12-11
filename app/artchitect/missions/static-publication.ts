import type {StaticProjection} from "./static-release-contract.ts";
import {staticLibraryCards} from "./static-library-model.ts";
import type {LibraryCard} from "./mission-visuals.ts";
export type AdmittedLibrary=Readonly<{region:"verdantia";version:string;cards:readonly LibraryCard[]}>;
/** This function validates and strips publication metadata. It does not confer approval.
 * Only the exact reviewed, versioned source may replace the null admission below. */
export function prepareStaticLibrary(projection:StaticProjection|null):AdmittedLibrary|null{
 if(projection===null)return null;
 return {region:projection.region,version:projection.version,cards:staticLibraryCards(projection)};
}
export function admittedStaticLibrary():AdmittedLibrary|null{
 return prepareStaticLibrary(null); // CLOSED: PAP-2529 assets and explicit publication receipt pending.
}
