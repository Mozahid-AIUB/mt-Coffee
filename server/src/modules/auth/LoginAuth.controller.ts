
import {
    Body,
    Controller,
    Headers,
    Post,
    Req,
    Res,
    UnauthorizedException
  } from '@nestjs/common';
  import { Throttle } from '@nestjs/throttler';
  import type { CookieOptions, Request, Response } from 'express';

  import { LoginAuthService } from './LoginAuth.service';
  import { LoginDto } from './dto/login.dto';
  import { RefreshTokenDto } from './dto/refresh-token.dto';

  const REFRESH_COOKIE = 'refresh_token';

  // One definition for all three handlers, so the flags cannot drift apart.
  // clearCookie matches a cookie by name, path and domain, so it has to be
  // given the same options that set it.
  const refreshCookieOptions = (): CookieOptions => ({
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/auth',
  });

  const REFRESH_COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

  @Controller('auth')
  export class LoginAuthController {
    constructor(
      private readonly loginAuthService: LoginAuthService,
    ) {}

    // React Native has no cookie jar, so the mobile app asks for the refresh
    // token in the response body by sending `X-Client: mobile`. Browsers never
    // send that header and keep using the HTTP-only cookie.
    private isMobileClient(client?: string) {
      return client?.toLowerCase() === 'mobile';
    }

    private setRefreshCookie(response: Response, refreshToken: string) {
      response.cookie(REFRESH_COOKIE, refreshToken, {
        ...refreshCookieOptions(),
        maxAge: REFRESH_COOKIE_MAX_AGE,
      });
    }

    @Throttle({ default: { limit: 5, ttl: 60000 } })
    @Post('login')
    async login(
      @Body() loginDto: LoginDto,
      @Res({ passthrough: true }) response: Response,
      @Headers('x-client') client?: string,
    ) {
      // 1. Authenticate the employee and generate tokens.
      const result = await this.loginAuthService.login(loginDto);

      // 2. Separate the refresh token from the response data.
      const { refreshToken, ...responseData } = result.data;

      // 3. Store the refresh token in an HTTP-only cookie.
      this.setRefreshCookie(response, refreshToken);

      // 4. Return the access token and employee information, adding the
      //    refresh token only for a client that cannot read the cookie.
      return {
        ...result,
        data: this.isMobileClient(client)
          ? { ...responseData, refreshToken }
          : responseData,
      };
    }

  @Post('refresh')
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Body() refreshTokenDto: RefreshTokenDto,
    @Headers('x-client') client?: string,
  ) {
    // 1. Read the refresh token from the cookie, falling back to the body for
    //    clients without cookie support.
    const refreshToken =
      request.cookies?.[REFRESH_COOKIE] ?? refreshTokenDto.refreshToken;

    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token is missing.');
    }

    // 2. Verify the token and generate replacement tokens.
    const result = await this.loginAuthService.refresh(refreshToken);

    // 3. Separate the new refresh token from the JSON response.
    const { refreshToken: newRefreshToken, ...responseData } = result.data;

    // 4. Update the HTTP-only cookie.
    this.setRefreshCookie(response, newRefreshToken);

    // 5. Return the new access token and employee information, adding the
    //    rotated refresh token only for a client that cannot read the cookie.
    return {
      ...result,
      data: this.isMobileClient(client)
        ? { ...responseData, refreshToken: newRefreshToken }
        : responseData,
    };
  }

  @Post('logout')
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Body() refreshTokenDto: RefreshTokenDto,
  ) {
    // 1. Read the refresh token from the cookie, or from the body.
    const refreshToken =
      request.cookies?.[REFRESH_COOKIE] ?? refreshTokenDto.refreshToken;

    // 2. Revoke the refresh token.
    const result = await this.loginAuthService.logout(refreshToken);

    // 3. Clear the refresh-token cookie.
    response.clearCookie(REFRESH_COOKIE, refreshCookieOptions());

    // 4. Return the logout result.
    return result;
  }


  }
