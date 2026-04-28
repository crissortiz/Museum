import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MuseumService } from './museum.service';
import { MuseumEntity } from './museum.entity';

@Module({
  imports: [TypeOrmModule.forFeature([MuseumEntity])],
  providers: [MuseumService]
})
export class MuseumModule {}
