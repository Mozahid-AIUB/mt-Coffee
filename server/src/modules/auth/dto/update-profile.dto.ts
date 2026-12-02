
import { Transform } from 'class-transformer';
import { IsOptional, IsString, Matches } from 'class-validator';

// Same rule the registration form enforces, so a name cannot be edited into
// something registration would have rejected.
const FULL_NAME = /^[\p{L}\p{M} ]{3,60}$/u;

export class UpdateProfileDto {
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Matches(FULL_NAME, {
    message: 'Full name must be 3 to 60 letters.',
  })
  fullName?: string;
}
