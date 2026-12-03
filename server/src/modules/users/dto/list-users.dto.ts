
import { IsBooleanString, IsOptional, IsString, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';

export class ListUsersDto {
  // Matches full name, employee ID, email or phone, case-insensitively
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(60)
  search?: string;

  // Query strings are always text, so "true"/"false" rather than a boolean
  @IsOptional()
  @IsBooleanString()
  isActive?: string;
}
