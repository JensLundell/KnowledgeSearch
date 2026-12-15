/* Groups the service interfaces that components receive through the provider. */

import type { IArticleService } from "./articleService";
import type { IListOfValuesService } from "./listOfValuesService";
import type { IPageConfigurationService } from "./pageConfigurationService";

export interface IServices {
  readonly articleService: IArticleService;
  readonly listOfValuesService: IListOfValuesService;
  readonly pageConfigurationService: IPageConfigurationService;
}
