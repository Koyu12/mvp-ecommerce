import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Profile, ProfileUpdate } from '@mvp/shared';
import { parseBody } from '../common/parse-body';
import { ApiErrors, ApiSession, zodSchema } from '../common/zod-schema';
import { CurrentUser, SessionGuard, type SessionUser } from '../auth/session.guard';
import { ProfileService } from './profile.service';

// The signed-in Customer's own profile. Email changes are not offered here.
@ApiTags('Account')
@ApiSession()
@Controller('profile')
@UseGuards(SessionGuard)
export class ProfileController {
  constructor(private readonly profiles: ProfileService) {}

  @ApiOperation({ summary: "The Customer's profile" })
  @ApiOkResponse({ schema: zodSchema(Profile) })
  @Get()
  get(@CurrentUser() user: SessionUser): Promise<Profile> {
    return this.profiles.get(user.id);
  }

  @ApiOperation({ summary: 'Change the name or phone. A blank phone clears it' })
  @ApiBody({ schema: zodSchema(ProfileUpdate, 'input') })
  @ApiOkResponse({ schema: zodSchema(Profile) })
  @ApiErrors(400)
  @Patch()
  update(@CurrentUser() user: SessionUser, @Body() body: unknown): Promise<Profile> {
    return this.profiles.update(user.id, parseBody(ProfileUpdate, body));
  }
}
