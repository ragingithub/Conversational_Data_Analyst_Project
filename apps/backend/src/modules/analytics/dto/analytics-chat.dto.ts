import { PipeTransform, Injectable, BadRequestException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { ZodSchema } from 'zod';

export class AnalyticsChatRequestDto {
  @ApiPropertyOptional({
    description: 'Existing conversation UUID to maintain follow-up context.',
    format: 'uuid',
  })
  conversationId?: string;

  @ApiProperty({
    description: 'Natural-language banking analytics question.',
    example: 'Show monthly onboarding applications by customer segment.',
    minLength: 1,
    maxLength: 1000,
  })
  message!: string;
}

@Injectable()
export class ZodValidationPipe implements PipeTransform {
  constructor(private readonly schema: ZodSchema) {}

  transform(value: unknown): unknown {
    const parsed = this.schema.safeParse(value);
    if (!parsed.success) {
      const messages = parsed.error.issues.map((i) => i.message);
      throw new BadRequestException(messages.join('; '));
    }
    return parsed.data;
  }
}
