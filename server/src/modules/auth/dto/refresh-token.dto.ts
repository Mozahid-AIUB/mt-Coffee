
import { IsOptional, IsString } from 'class-validator';

// Browsers send the refresh token in an HTTP-only cookie, so the body is empty
// for them. The mobile app has no cookie jar and sends it here instead, which
// is why the field is optional: the controller requires one of the two.
export class RefreshTokenDto {
  @IsOptional()
  @IsString()
  refreshToken?: string;
}
