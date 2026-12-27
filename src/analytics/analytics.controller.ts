import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../auth/types/auth-user.type.js';
import { AnalyticsService } from './analytics.service.js';
import { DateRangeQueryDto } from './dto/date-range-query.dto.js';
import { CategoryBreakdownQueryDto } from './dto/category-breakdown-query.dto.js';
import { MonthlyQueryDto } from './dto/monthly-query.dto.js';

@Controller('analytics')
@UseGuards(JwtAuthGuard)
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('summary')
  getSummary(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: DateRangeQueryDto,
  ) {
    return this.analyticsService.getSummary(user.id, query);
  }

  @Get('by-category')
  getByCategory(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: CategoryBreakdownQueryDto,
  ) {
    return this.analyticsService.getByCategory(user.id, query);
  }

  @Get('monthly')
  getMonthly(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: MonthlyQueryDto,
  ) {
    return this.analyticsService.getMonthly(user.id, query);
  }
}
