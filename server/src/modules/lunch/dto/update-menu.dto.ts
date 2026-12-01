import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsOptional,
  Matches,
  ValidateNested,
} from 'class-validator';

import { LunchDishDto } from './create-menu.dto';

export class UpdateMenuDto {
  // Both fields are optional so an admin can move the cut-off without
  // resending the dishes, which is refused once anybody has checked in.
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => LunchDishDto)
  dishes?: LunchDishDto[];

  // When check-in closes, as "HH:mm" on the day before the lunch date, in
  // Bangladesh time.
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, {
    message: 'cutoffTime must be a 24-hour time such as "22:00".',
  })
  cutoffTime?: string;
}
