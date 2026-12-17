# Variable Relationship Map

This map records verified current 05 owners, inputs, commands, and cross-system dependencies. The [transition overview](Winemaker04_to_05_Transition_Overview.md) describes direction and Winemaker04 evidence, not runtime behavior. Detailed player behavior and the integration-status boundary are in [application flow](application-flow.md). Current numeric coefficients, catalogs, and balance values are provisional implementation choices unless the [design record](design.md) explicitly approves them.

## Command, simulation, and commit flow

```mermaid
flowchart TB
  PLAYER["Player action in React game panels"] --> PREVIEW["ActionPreviews: pure decision, projected outcome, candidate discarded"]
  PLAYER --> CLIENT["CompanyClient: retain command ID, payload, expected revision"]
  CLIENT --> API["HTTP authority: /companies/:id/commands or /resolve"]
  API --> SESSION["CompanySession: revision, receipt, recovery boundary"]
  SESSION --> ROUTER["readGameCommand + decideCommand"]

  ROUTER -->|"time.advance"| TIME["AdvanceTime: one weekly candidate"]
  ROUTER -->|"estate / harvest"| ESTATEACT["EstateActions"]
  ROUTER -->|"vessel / cellar"| EQUIPMENTACT["EquipmentActions"]
  ROUTER -->|"wine operations"| WINEACT["WineActions + Transactions"]
  ROUTER -->|"sales / contracts"| COMMACT["CommercialActions"]

  TIME --> WEATHER["Calendar interval + reproducible weekly weather"]
  WEATHER --> VINEYARD["Vineyard crop ledger, condition, ripeness, rot"]
  VINEYARD --> WORK["Harvest work: staff, priority, weather, ripe crop, free storage, wage arrears"]
  WORK -->|"feasible week-end output"| HARVEST["Create grape lot: origin + immutable anchors"]
  TIME -->|"existing live lots only"| DAILY["Seven daily stored-lot steps"]
  LOT["Physical lot + inventory holding"] --> DAILY
  VESSEL["Vessel material, fill, condition, use history"] --> ENV["Resolve day's actual wine environment"]
  CELLAR["Cellar temperature"] --> ENV
  HOLDING["Inventory placement and occupied volume"] --> ENV
  DAILY --> ENV
  ENV --> DEV["Fermentation/extraction, maturation, risks, bottle development"]
  DEV -->|"updated physical state + history"| LOT
  HARVEST -->|"new lots skip this week's daily steps"| CANDIDATE["Complete company candidate"]
  DAILY --> CANDIDATE
  WORK --> CANDIDATE
  FINANCE["Cash postings + wage arrears"] --> CANDIDATE
  COMM["Commercial status and offers"] --> CANDIDATE
  EQUIPMENT["Vessel wear"] --> CANDIDATE
  CANDIDATE --> VALIDATE["Current-shape and cross-domain validation"]
  ESTATEACT --> VALIDATE
  EQUIPMENTACT --> VALIDATE
  WINEACT --> VALIDATE
  COMMACT --> VALIDATE
  VALIDATE --> COMMIT["PostgreSQL transaction: snapshot + revision + receipt"]
  COMMIT --> REFRESH["Client reloads committed snapshot"]
  REFRESH --> VIEW["CompanyView: derived UI read model"]
  VIEW --> PLAYER
```

## Vineyard site, land appraisal, and harvest

```mermaid
flowchart TB
  CATALOG["Site catalog\naltitude bounds/optimum, price band\neight aspect ratings, soil labels, reputation"]
  SOILINFO["Site-authored soil labels\ndescriptive only"]
  SITEFACTORS["Physical site inputs\naltitude/aspect, drainage, sunlight, fertility"]
  CATALOG --> SOILINFO
  CATALOG --> SITEFACTORS
  GRAPE["Grape catalog\nsite preferences + variety traits"]
  INPUT["vineyard.establish\nname, site, grape, area, altitude, aspect, density"]
  INPUT --> VALIDATE["Strict command and current-state validation"]
  CATALOG --> VALIDATE
  VALIDATE --> VINEYARD["Persisted Vineyard\nsite/grape/area/altitude/aspect/density\ncrop and vine condition"]
  INPUT --> APPRAISAL["Regional land appraisal\naltitude suitability + aspect rating\naveraged regional modifier\nprice inside the site's band"]
  VINEYARD --> APPRAISAL
  SITEFACTORS --> APPRAISAL
  CATALOG --> APPRAISAL
  APPRAISAL --> PREVIEW["Establishment preview"]
  APPRAISAL --> PURCHASE["Land purchase posting"]
  APPRAISAL --> ASSET["Company land-asset summary"]
  PURCHASE --> FINANCE["Cash and ledger"]
  VINEYARD --> ASSET

  VINEYARD --> POTENTIAL["Terroir Potential\nphysical site/grape fit + condition"]
  SITEFACTORS --> POTENTIAL
  GRAPE --> POTENTIAL
  VINEYARD --> YIELDFACTORS["Shared crop-yield ceiling factors\nbase per hectare × area × density ratio\nsite/grape fit × productivity"]
  SITEFACTORS --> YIELDFACTORS
  GRAPE --> YIELDFACTORS
  YIELDFACTORS --> POTENTIALYIELD["Full-season potential\ncurrent condition applied\nexcludes seasonal progress/weather"]
  VINEYARD --> YIELDFACTORS
  YIELDFACTORS --> CROP["Actual produced crop"]
  WEATHER["Weekly weather + season progress"] --> CROP
  VINEYARD --> CROP
  VINEYARD --> CLIMATE["Weekly crop response\naltitude/aspect microclimate, site fit, sunlight"]
  SITEFACTORS --> CLIMATE
  GRAPE --> CLIMATE
  CLIMATE --> CROP
  CROP --> LEDGER["Crop ledger\nproduced, harvested, lost, ripe standing"]
  LEDGER --> HARVEST["Harvest output"]
  POTENTIAL --> ORIGIN["Immutable harvest origin snapshot"]
  HARVEST --> ORIGIN
  VINEYARD --> ORIGIN
  CATALOG --> ORIGIN
  ORIGIN --> ANCHORS["Raw Material Anchors + lot provenance"]
  CATALOG --> PRESTIGE["Origin Prestige\nstatic site-authored reputation"]
  PRESTIGE --> ORIGIN
```

## Scene route and panel flow

```mermaid
flowchart LR
  VIEW["Refreshed CompanyView"] --> VISUALS["Pixi scene visuals"]
  VIEW --> PANELS["Target-specific React panel"]
  HOTSPOT["Canvas hotspot"] --> ROUTE["sceneNavigation target"]
  SHORTCUT["Keyboard-accessible destination button"] --> ROUTE
  ROUTE --> WORKSPACE["App selection + GameWorkspace"]
  WORKSPACE --> PANELS
  PANELS --> COMMAND["Explicit GameCommand"]
  COMMAND --> AUTHORITY["readGameCommand + decideCommand"]
  AUTHORITY --> COMMIT["Committed company snapshot"]
  COMMIT --> VIEW
```

## Sensory, assessment, and commercial flow

```mermaid
flowchart LR
  ANCHORS["Immutable Raw Material Anchors"] --> STRUCT["deriveStructure"]
  ANCHORS --> TASTE["deriveTaste"]
  ORIGIN["Grape/site origin and blend source fractions"] --> STRUCT
  ORIGIN --> TASTE
  PHYSICAL["Current physical concentrations, elapsed lot age, and wine-development age"] --> STRUCT
  PHYSICAL --> TASTE
  PHYSICAL --> FAULTS["Physical fault diagnosis"]
  PHYSICAL --> RISK["Continuous physical-risk intensity"]

  STRUCT --> STARGET["Contextual structure targets"]
  TASTE --> TTARGET["Contextual taste targets"]
  ANCHORS --> STARGET
  ANCHORS --> TTARGET
  ORIGIN --> STARGET
  ORIGIN --> TTARGET
  STARGET --> SCORE["Shared evaluateProfile framework"]
  TTARGET --> SCORE
  SCORE --> ASSESS["Structure fit + taste fit"]
  FAULTS --> ASSESS
  ASSESS --> QUALITY["Provisional quality policy"]
  RISK --> QUALITY

  ASSESS --> QUOTE["Direct-sale quote"]
  ORIGIN --> QUOTE
  CUSTOMER["NPC buyer"] --> QUOTE
  QUOTE --> SELL["wine.sell"]
  SELL --> INV["Consume held bottles"]
  SELL --> FIN["Post sale revenue"]
  SELL --> HISTORY["Sale records + lot history"]
  ASSESS --> ELIGIBLE["Contract eligibility"]
  CONTRACT["NPC contract terms"] --> ELIGIBLE
  INV --> ELIGIBLE
  ELIGIBLE --> CONTRACTCMD["contract.accept / reserve / fulfill"]
  CONTRACTCMD --> INV
  CONTRACTCMD --> FIN
  CONTRACTCMD --> HISTORY

  PHYSICAL --> BOTTLE["wine.bottle: snapshot assessment"]
  ASSESS --> BOTTLE
  BOTTLE --> INV
  BOTTLE --> HISTORY
```

## Textual relationship index

| Variable or relationship | Owner and state kind | Inputs and transformation | Consumers and changing commands | 05 source |
|---|---|---|---|---|
| Company composition | Core; persisted company snapshot | Calendar, elapsed week, ID sequence, and domain-owned estate, winery, inventory, equipment, finance, work, and commercial sections form one exact current shape. | All commands return a candidate; validation checks shapes and cross-domain invariants before persistence. | [CompanyState.ts](../../src/game/core/CompanyState.ts), [SnapshotValidation.ts](../../src/game/core/SnapshotValidation.ts) |
| Calendar and weekly weather | Calendar and vineyard rules; persisted date and weather | `time.advance` plans the next calendar interval and resolves reproducible weather from date/week context. | Weather drives crop growth/ripening and harvest feasibility; the calendar is shown in the shell. | [Calendar.ts](../../src/game/calendar/Calendar.ts), [AdvanceTime.ts](../../src/game/simulation/AdvanceTime.ts), [vineyard/Rules.ts](../../src/game/vineyard/Rules.ts) |
| Vineyard selection and land appraisal | Vineyard catalog/rules; selected parcel facts persisted, appraisal derived | Establishment persists site, grape, area, altitude, aspect, and integer vines per hectare. The site catalog owns permitted/optimal altitude ranges, the per-hectare price band, aspect suitability ratings, descriptive soil types, and physical site inputs. Soil names come from the selected site and are not a separate planting choice or numeric modifier. Altitude suitability is 1 in the optimum window and tapers linearly to 0 at the region bounds. The regional modifier averages altitude and aspect suitability; per-hectare price is interpolated within the site's band and multiplied by area, with whole-cent rounding. | The same appraisal feeds the establishment preview, land purchase posting, vineyard detail breakdown, and company land-asset summary. Density does not affect land price. The appraisal itself is derived, not stored as a second value. | [Commands.ts](../../src/game/core/Commands.ts), [SnapshotValidation.ts](../../src/game/core/SnapshotValidation.ts), [vineyard/Catalog.ts](../../src/game/vineyard/Catalog.ts), [vineyard/Origin.ts](../../src/game/vineyard/Origin.ts), [vineyard/Rules.ts](../../src/game/vineyard/Rules.ts), [CompanyView.ts](../../src/game/queries/CompanyView.ts), [EstateActions.ts](../../src/game/commands/EstateActions.ts) |
| Vineyard yield potential and crop ledger | Vineyard domain; potential derived, produced/harvested/lost/ripe quantities persisted | Full-season potential is base yield kg/ha × area × (vines/ha ÷ 5,000) × site/grape suitability × site productivity × current vine condition. The 5,000 vines/ha reference preserves the existing 05 per-hectare base. The rounded total-vine count is informational and is not multiplied back into the potential calculation. Potential excludes weekly weather and seasonal progress; it is not a forecast or promise. Actual `cropKg` accumulates through weekly growth, temperature fit, and condition while retaining the existing same-year crop floor and harvest ledger. | `vineyard.establish` sets density within the current integer range; weekly simulation produces actual crop. CompanyView and establishment preview expose the same potential breakdown separately from produced crop and ripe standing fruit. | [vineyard/Rules.ts](../../src/game/vineyard/Rules.ts), [AdvanceTime.ts](../../src/game/simulation/AdvanceTime.ts), [CompanyView.ts](../../src/game/queries/CompanyView.ts), [SnapshotValidation.ts](../../src/game/core/SnapshotValidation.ts) |
| Vineyard crop and origin | Vineyard domain; persisted crop/parcel state and captured lot origin | Selected altitude and aspect affect microclimate, site/grape fit, sunlight exposure, and crop response; density affects the yield ceiling. Site/grape suitability and current vine condition contribute to Terroir Potential; land value and Origin Prestige do not enter that calculation. Origin Prestige is the static site-authored commercial reputation. Produced crop is accounted for as harvested, lost, ripe standing, and unripe standing fruit; new rot affects standing fruit only. Harvest snapshots vineyard, region/site, grape, altitude, aspect, vintage, Terroir Potential, and Origin Prestige. | `vineyard.establish`, `harvest.start`, `harvest.cancel`, `harvest.priority`, and weekly simulation. The immutable origin flows into anchors, sensory target context, and commercial inputs. | [vineyard/Catalog.ts](../../src/game/vineyard/Catalog.ts), [vineyard/Origin.ts](../../src/game/vineyard/Origin.ts), [vineyard/Rules.ts](../../src/game/vineyard/Rules.ts), [wine/types.ts](../../src/game/wine/types.ts), [wine/Anchors.ts](../../src/game/wine/Anchors.ts), [wine/Provenance.ts](../../src/game/wine/Provenance.ts), [EstateActions.ts](../../src/game/commands/EstateActions.ts) |
| Harvest work and output | Work owns staff/activities; vineyard and inventory own crop/storage | Worker capacity is shared evenly among productive assigned activities. Blocked or capped activities release unused time for another fair-share round; priority and stable ID order settle contested crop/storage. Feasible work depends on ripeness, rain, crop, receiving space, and wage arrears. Applied work updates experience. | Partial output is applied at week end and creates a grape lot and a gram holding; the new lot starts daily wine development next week. | [work/Rules.ts](../../src/game/work/Rules.ts), [AdvanceTime.ts](../../src/game/simulation/AdvanceTime.ts) |
| Inherited anchors and physical lot | Wine domain; immutable anchors/origin plus mutable process/development/history state | Harvest maps vineyard conditions into sugar, acidity, phenolic, aroma, body, and aging-potential baselines. Modeled aroma starts expressed; loss cannot be re-released from its anchor. Pressing and later operations transform physical state while preserving source identity and lineage. | Press, fermentation setup, split, blend, transfer, bottle, discard, sale, and daily development. Lot identity and anchors inform sensory/taste projections and target context. | [wine/types.ts](../../src/game/wine/types.ts), [wine/Anchors.ts](../../src/game/wine/Anchors.ts), [wine/Operations.ts](../../src/game/wine/Operations.ts) |
| Inventory quantity, placement, and reservation | Inventory; persisted holding/allocation state | One positive holding per live lot stores integer grams, millilitres, or 750 ml bottle counts with location and optional vessel ID. Reserved bottles reduce quantity available to other commands. | Pressing, transfer, split, blend, bottling, discard, sale, and contract delivery consume or replace holdings. Each vessel holds one coherent liquid lot; blend is explicit. | [inventory/types.ts](../../src/game/inventory/types.ts), [inventory/Rules.ts](../../src/game/inventory/Rules.ts), [WineActions.ts](../../src/game/commands/WineActions.ts) |
| Vessel environment and wine development | Equipment resolves transient environment; wine rules own physical changes | Holding/occupied volume, vessel material/condition/use history, cellar temperature, and active fermentation settings resolve temperature, oxygen ingress, oak influence, and contamination pressure. The active fermentation setpoint is treated as actual temperature; after it ends the cellar temperature applies. | During each weekly advance, every existing stored lot receives seven daily development steps. Daily rules order fermentation/extraction, maturation, and risk changes. New harvest lots wait until the next interval. | [equipment/Rules.ts](../../src/game/equipment/Rules.ts), [simulation/DevelopStoredLot.ts](../../src/game/simulation/DevelopStoredLot.ts), [wine/Development.ts](../../src/game/wine/Development.ts), [wine/Maturation.ts](../../src/game/wine/Maturation.ts), [wine/Risks.ts](../../src/game/wine/Risks.ts) |
| Sensory expression | Evaluation; derived current view, not persisted lot state | Current physical values and grape/source identity derive six structural dimensions, taste families, and descriptors. Blend source fractions retain varietal context. | Cellar view and forecast; projection changes as the physical lot develops or is processed. | [evaluation/Sensory.ts](../../src/game/evaluation/Sensory.ts), [evaluation/Taste.ts](../../src/game/evaluation/Taste.ts) |
| Targets, fit, faults, and quality | Evaluation; derived assessments | Grape/source anchors and current sensory values produce bounded contextual structure and taste targets. Both use `evaluateProfile`. Fault diagnoses come from physical conditions and remain separate from structural imbalance. | Cellar axes/descriptors, sale quote and contract eligibility, and historical bottling assessment. Current quality starts with structure fit and applies one reduction from the strongest continuous physical-risk intensity; diagnosis display and severe-fault refusal retain separate thresholds. | [evaluation/Profiles.ts](../../src/game/evaluation/Profiles.ts), [evaluation/MovingTargets.ts](../../src/game/evaluation/MovingTargets.ts), [evaluation/Assessment.ts](../../src/game/evaluation/Assessment.ts), [wine/Risks.ts](../../src/game/wine/Risks.ts) |
| Maturation and bottle history | Wine; persisted elapsed lot age, wine-development age, maturity, physical state, process/history, and bottling snapshot | Temperature and aging potential advance maturation daily; oak and lees contact apply where configured. Wine-development age advances under the maturation eligibility rule, while elapsed age counts all storage since harvest. Bottled wine keeps developing in bottle storage and can move from development into a maturity window and later decline. | Wine age informs taste, buyer maturity and contract eligibility. `wine.bottle` stores the current assessment and history while converting inventory from millilitres to bottles. Cellar forecast simulates a copy under present conditions. | [wine/Maturation.ts](../../src/game/wine/Maturation.ts), [wine/Operations.ts](../../src/game/wine/Operations.ts), [queries/CompanyView.ts](../../src/game/queries/CompanyView.ts) |
| NPC commerce, contracts, reservations, and sales | Commercial owns buyer/contract/sale state; inventory owns reserved bottles | Quotes combine current assessment, buyer taste fit, maturity preference, source-weighted Origin Prestige, and relationship. Company-local offers are generated in week 1 and every fourth week; eligibility checks delivery week, bottle form, target quantity, structure, taste, age, severe physical faults, and any required grape across all blend sources. Overdue offers expire; accepted contracts default, with one relationship loss on transition. These numerical terms and preferences are provisional. | Reservations protect bottles from other commands. Sale/delivery consumes holdings once, records revenue, updates customer outcome, and appends sale history. Direct-sale relationship gain scales with quantity; split contract deliveries credit the target once. Command receipts and company revisions protect retries/concurrency. | [commercial/types.ts](../../src/game/commercial/types.ts), [commercial/Rules.ts](../../src/game/commercial/Rules.ts), [CommercialActions.ts](../../src/game/commands/CommercialActions.ts), [inventory/Rules.ts](../../src/game/inventory/Rules.ts), [session.ts](../../src/authority/session.ts) |
| Cash, costs, and wages | Finance; persisted integer cents, postings, arrears | Domain actions add dated postings for land/equipment/processing and commercial income. Weekly wages are paid from available cash; any unpaid remainder persists as arrears and blocks new harvest work. | Purchase and processing actions, weekly `time.advance`, sales/contracts, and finance UI. Borrowing and loan obligations are not part of this core loop. | [finance/Rules.ts](../../src/game/finance/Rules.ts), [finance/ProcessingCosts.ts](../../src/game/finance/ProcessingCosts.ts), [EstateActions.ts](../../src/game/commands/EstateActions.ts), [EquipmentActions.ts](../../src/game/commands/EquipmentActions.ts) |
| Command, validation, and commit | Command boundary, authority, and save adapter; candidate then persisted snapshot/revision/receipt | Client retains stable command ID and expected revision. The server validates the command and current company, calculates a complete candidate, then atomically commits it with the revision and receipt. | Accepted snapshots are reloaded into `CompanyView`; retries use receipts, stale revisions reject, and unresolved outcomes block additional work until recovery. | [Commands.ts](../../src/game/core/Commands.ts), [decideCommand.ts](../../src/game/core/decideCommand.ts), [session.ts](../../src/authority/session.ts), [PostgresCompanySavePort.ts](../../src/server/postgres/PostgresCompanySavePort.ts), [CompanyClient.ts](../../src/client/CompanyClient.ts) |
| Read model, action previews, and UI | Query layer; derived non-persisted presentation data | `companyView` calculates vineyard appraisals and full-season yield potential alongside assessments, readiness, forecasts, availability, work previews, finance summaries, and commercial display data. It exposes current soil labels and density bounds to the establishment UI. `vineyardEstablishmentPreview` uses the vineyard creation rule; `previewCommand` evaluates the same pure command path as execution and discards its candidate. | React renders the result in Estate, Winery, Cellar, Company, and Management panels. Scene hotspots and keyboard-accessible destination buttons route through `sceneNavigation` to a target-specific panel; the canvas and panels read current company facts and issue changes only as commands. | [CompanyView.ts](../../src/game/queries/CompanyView.ts), [ActionPreviews.ts](../../src/game/queries/ActionPreviews.ts), [sceneNavigation.ts](../../src/components/game/sceneNavigation.ts), [GameWorkspace.tsx](../../src/components/game/GameWorkspace.tsx), [src/components/game](../../src/components/game/), [App.tsx](../../src/App.tsx) |

## Timing, invariants, and visible effects

`time.advance` is one explicit weekly command. It uses the next calendar interval to resolve weather and crop growth, calculates partial harvest work, develops only lots that existed at the start of the interval through seven daily steps, and creates new harvest lots at week end. It then updates vessel wear, wage postings/arrears, commercial transition results, and the calendar in one candidate. The complete company shape and cross-domain invariants are checked before the authority can commit it. A rejected command or failed commit does not publish its candidate.

The core physical invariants include one live inventory holding per lot, no duplicate liquid occupants in a vessel, vessel capacity limits, reservations covered by available bottled inventory, finite physical wine values bounded by inherited capacity where appropriate, cash equal to ledger postings, and no negative or duplicate-consumed inventory. A lot's current structure/taste assessment and forecast are projections; the bottling assessment is a historical snapshot. The current saved schema is authoritative; no older-save migration is maintained.

The game currently uses prototype catalogs and tunable numeric choices for its growth, processing, development, targets, quality policy, and commerce. Those values should be changed in owning rules and reviewed as game balance; this map documents their dependency structure, not a claim that those values were approved as design formulas.
